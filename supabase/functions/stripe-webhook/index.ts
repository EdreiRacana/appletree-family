// Supabase Edge Function: stripe-webhook
// Stripe avisa aquí cuando se confirma un pago; se activa Familia Plus.
// Se verifica la firma de Stripe: nadie más puede activar un plan.
//
// Secretos: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET (whsec_…)
// En Stripe → Developers → Webhooks, apuntar a:
//   https://<proyecto>.supabase.co/functions/v1/stripe-webhook
// con los eventos:
//   checkout.session.completed
//   checkout.session.async_payment_succeeded   (OXXO pagado)
//   invoice.paid                               (cada mes de la suscripción)
// Esta función NO requiere sesión: al desplegarla, desactivar "Verify JWT".

// deno-lint-ignore-file no-explicit-any
declare const Deno: any

function firstKey(jsonVar: string, legacyVar: string): string {
  try {
    const raw = Deno.env.get(jsonVar)
    if (raw) {
      const v = Object.values(JSON.parse(raw) as Record<string, string>)[0]
      if (v) return v
    }
  } catch { /* usar la vieja */ }
  return Deno.env.get(legacyVar) || ''
}
const serverHeaders = (key: string): Record<string, string> =>
  key.startsWith('sb_') ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` }

const enc = new TextEncoder()
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

async function verify(payload: string, header: string, secret: string): Promise<boolean> {
  const parts = Object.fromEntries(header.split(',').map(kv => { const i = kv.indexOf('='); return [kv.slice(0, i), kv.slice(i + 1)] }))
  const t = parts.t
  const sigs = header.split(',').filter(kv => kv.startsWith('v1=')).map(kv => kv.slice(3))
  if (!t || !sigs.length) return false
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false   // 5 minutos
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expected = hex(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${payload}`)))
  return sigs.some(s => safeEqual(s, expected))
}

async function applyPayment(args: Record<string, unknown>) {
  const url = Deno.env.get('SUPABASE_URL')
  const key = firstKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
  const res = await fetch(`${url}/rest/v1/rpc/apply_plan_payment`, {
    method: 'POST',
    headers: { ...serverHeaders(key), 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!res.ok) throw new Error(`apply_plan_payment ${res.status}: ${await res.text()}`)
  return res.json()
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405 })
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET')
  if (!secret) return new Response('Falta STRIPE_WEBHOOK_SECRET', { status: 500 })
  const payload = await req.text()
  if (!(await verify(payload, req.headers.get('Stripe-Signature') || '', secret))) {
    return new Response('Firma inválida', { status: 400 })
  }

  try {
    const event = JSON.parse(payload)
    const obj = event.data?.object ?? {}

    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const treeId = obj.client_reference_id || obj.metadata?.tree_id
      if (!treeId) return new Response('sin familia', { status: 200 })
      if (obj.mode === 'payment') {
        // OXXO: llega "completed" sin pagar; se activa con async_payment_succeeded.
        if (obj.payment_status !== 'paid') return new Response('pendiente', { status: 200 })
        await applyPayment({
          p_tree: treeId, p_ref: obj.payment_intent || obj.id, p_kind: 'anual',
          p_amount: (obj.amount_total ?? 0) / 100, p_currency: obj.currency,
          p_user: obj.metadata?.user_id || null, p_customer: obj.customer || null,
          p_founding: obj.metadata?.founding === '1',
        })
      }
      // Suscripción mensual: se activa con invoice.paid (trae el periodo).
      return new Response('ok', { status: 200 })
    }

    if (event.type === 'invoice.paid') {
      const line = obj.lines?.data?.[0]
      const treeId = obj.subscription_details?.metadata?.tree_id || obj.parent?.subscription_details?.metadata?.tree_id || line?.metadata?.tree_id
      if (!treeId) return new Response('sin familia', { status: 200 })
      const end = line?.period?.end ? new Date(line.period.end * 1000).toISOString() : null
      await applyPayment({
        p_tree: treeId, p_ref: obj.id, p_kind: 'mensual', p_until: end,
        p_amount: (obj.amount_paid ?? 0) / 100, p_currency: obj.currency,
        p_user: obj.subscription_details?.metadata?.user_id || null,
        p_customer: obj.customer || null,
        p_subscription: typeof obj.subscription === 'string' ? obj.subscription : (obj.parent?.subscription_details?.subscription ?? null),
      })
      return new Response('ok', { status: 200 })
    }

    return new Response('ignorado', { status: 200 })
  } catch (e) {
    // 500 → Stripe reintenta más tarde.
    return new Response(e instanceof Error ? e.message : 'Error', { status: 500 })
  }
})
