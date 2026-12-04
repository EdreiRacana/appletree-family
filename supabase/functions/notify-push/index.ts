// Edge Function: envía push notifications a los suscriptores del usuario
// destinatario cuando entra un row nuevo en public.notifications.
//
// Invocada por trigger en migration 011 vía pg_net.
//
// Config (Supabase → Edge Functions → notify-push → Secrets):
//   VAPID_PUBLIC_KEY   — public key generada
//   VAPID_PRIVATE_KEY  — private key generada
//   VAPID_SUBJECT      — mailto:no-reply@applefamilytree.com

// deno-lint-ignore-file no-explicit-any
import { serve } from 'https://deno.land/std@0.203.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import webpush from 'https://esm.sh/web-push@3.6.7'

const SB_URL = Deno.env.get('SUPABASE_URL') || ''
// ── Llaves de Supabase ───────────────────────────────────────────────────
// Se usan las llaves NUEVAS (sb_publishable_… / sb_secret_…) que Supabase
// inyecta como JSON en SUPABASE_PUBLISHABLE_KEYS / SUPABASE_SECRET_KEYS; si
// no existen, se cae a las viejas (anon / service_role). Así se pueden
// desactivar las llaves viejas sin romper la función.
function firstKey(jsonVar: string, legacyVar: string): string {
  try {
    const raw = Deno.env.get(jsonVar)
    if (raw) {
      const v = Object.values(JSON.parse(raw) as Record<string, string>)[0]
      if (v) return v
    }
  } catch { /* formato inesperado: usar la vieja */ }
  return Deno.env.get(legacyVar) || ''
}
const SB_SERVICE_KEY = firstKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
// Secreto compartido con el trigger de la base (Vault 'push_webhook_secret').
const PUSH_SECRET = Deno.env.get('PUSH_WEBHOOK_SECRET') || ''
const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY') || ''
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY') || ''
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') || 'mailto:no-reply@applefamilytree.com'
const APP_URL = Deno.env.get('APP_URL') || 'https://applefamilytree.com'

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE)
}

interface NotificationRow {
  id: string
  user_id: string
  type: string
  title: string
  body: string | null
  action: string | null
  related_id: string | null
  is_important?: boolean | null
}

// Todos los tipos donde queremos que la notif se quede visible hasta que el
// usuario la descarte (requireInteraction en el SW).
const IMPORTANT_TYPES = new Set([
  'chat',
  'event_comment',
  'story_comment',
  'wall',
  'birthday',
  'event',
])

function actionToUrl(action: string | null, relatedId: string | null): string {
  switch (action) {
    case 'open_chat':          return `${APP_URL}/?chat=${relatedId || ''}`
    case 'open_event_thread':  return `${APP_URL}/?event=${relatedId || ''}`
    case 'open_wall':          return `${APP_URL}/?wall=1`
    case 'open_stories':       return `${APP_URL}/?stories=1`
    case 'open_member':        return `${APP_URL}/?member=${relatedId || ''}`
    default:                    return APP_URL
  }
}

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  // Solo la base de datos (con el secreto compartido) puede pedir un push.
  // La función se despliega sin verificación JWT del gateway (las llaves
  // nuevas no son JWT), así que esta revisión es la que protege.
  if (!PUSH_SECRET || req.headers.get('x-push-secret') !== PUSH_SECRET) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })
  }

  if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
    return new Response(JSON.stringify({ error: 'VAPID keys missing' }), { status: 500 })
  }

  // Acepta 2 formatos de invocacion:
  //   1) Trigger custom (migration 011):  { notification: {...} }
  //   2) Supabase Database Webhook:       { type: 'INSERT', table: 'notifications', record: {...} }
  let raw: any = {}
  try { raw = await req.json() } catch { /* ignore */ }

  const claimed: { id?: string } | undefined =
    raw?.notification
    ?? (raw?.type === 'INSERT' && raw?.table === 'notifications' ? raw.record : undefined)

  if (!claimed?.id) {
    return new Response(JSON.stringify({ error: 'invalid body' }), { status: 400 })
  }

  const admin = createClient(SB_URL, SB_SERVICE_KEY)

  // Seguridad: NO confiamos en el contenido que llega en el body (cualquiera
  // con la anon key podía mandar un push con texto arbitrario a cualquier
  // usuario). Solo usamos el id y cargamos la notificación real de la base;
  // además debe ser reciente para evitar re-envíos.
  const { data: n } = await admin
    .from('notifications')
    .select('id, user_id, type, title, body, action, related_id, is_important, created_at')
    .eq('id', claimed.id)
    .maybeSingle<NotificationRow & { created_at: string }>()
  if (!n?.user_id) {
    return new Response(JSON.stringify({ error: 'not found' }), { status: 404 })
  }
  if (Date.now() - new Date(n.created_at).getTime() > 5 * 60 * 1000) {
    return new Response(JSON.stringify({ ok: true, skipped: 'stale' }), { status: 200 })
  }

  // Respeta la preferencia push_enabled
  const { data: pref } = await admin
    .from('notification_prefs')
    .select('push_enabled')
    .eq('user_id', n.user_id)
    .maybeSingle()
  if (pref && pref.push_enabled === false) {
    return new Response(JSON.stringify({ ok: true, skipped: 'push_disabled' }), { status: 200 })
  }

  // Suscripciones del usuario destinatario
  const { data: subs } = await admin
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', n.user_id)

  if (!subs || subs.length === 0) {
    return new Response(JSON.stringify({ ok: true, sent: 0 }), { status: 200 })
  }

  const important = n.is_important === true || IMPORTANT_TYPES.has(n.type)

  const payload = JSON.stringify({
    title: n.title || 'AppleFamily Tree',
    body: n.body || '',
    url: actionToUrl(n.action, n.related_id),
    notificationId: n.id,
    // Tag ÚNICO por notif → nunca reemplaza en silencio a otra pendiente.
    // El SW ya usa renotify:true por si el server o el cliente reutilizan un tag.
    tag: n.id,
    important,
    timestamp: Date.now(),
  })

  // TTL alto → si el celular está offline, el push server (FCM/APNs/Mozilla)
  // guarda la notif hasta 4 semanas y la entrega cuando el device vuelve.
  const sendOpts = { TTL: 60 * 60 * 24 * 28, urgency: important ? 'high' : 'normal' }

  const results = await Promise.allSettled(
    subs.map(async (s: any) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          sendOpts,
        )
        await admin.from('push_subscriptions').update({ last_used_at: new Date().toISOString() }).eq('id', s.id)
        return { id: s.id, ok: true }
      } catch (err: any) {
        // 404 / 410 → subscription expiró → borrar
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await admin.from('push_subscriptions').delete().eq('id', s.id)
        }
        return { id: s.id, ok: false, error: err?.message || String(err) }
      }
    }),
  )

  const sent = results.filter(r => r.status === 'fulfilled' && (r.value as any).ok).length
  return new Response(JSON.stringify({ ok: true, sent, total: subs.length }), { status: 200 })
})
