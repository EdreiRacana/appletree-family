// Supabase Edge Function: create-checkout
// Crea la página de pago de Stripe para Familia Plus de UNA familia.
// Cualquier familiar del árbol puede pagar (uno paga y todos lo tienen).
//
// Secretos (Supabase → Edge Functions → Secrets):
//   STRIPE_SECRET_KEY       sk_live_… (o sk_test_… para probar)
//   STRIPE_PRICE_ANUAL      price_… pago único de 1 año (tarjeta u OXXO)
//   STRIPE_PRICE_MENSUAL    price_… suscripción mensual (tarjeta)
//   STRIPE_COUPON_FUNDADORES  opcional: cupón del precio de lanzamiento (solo anual)
//   APP_URL                 https://applefamilytree.com
//
// Front: supabase.functions.invoke('create-checkout', { body: { treeId, plan } })

// deno-lint-ignore-file no-explicit-any
declare const Deno: any

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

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

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json(405, { error: 'Método no permitido' })
  try {
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
    const priceAnual = Deno.env.get('STRIPE_PRICE_ANUAL')
    const priceMensual = Deno.env.get('STRIPE_PRICE_MENSUAL')
    if (!stripeKey || !priceAnual || !priceMensual) return json(503, { error: 'PAGOS_NO_CONFIGURADOS' })

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = firstKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
    const auth = req.headers.get('Authorization') || ''
    if (!auth.startsWith('Bearer ')) return json(401, { error: 'Inicia sesión para continuar' })
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: auth } })
    if (!userRes.ok) return json(401, { error: 'Sesión inválida' })
    const user = await userRes.json()

    const { treeId, plan } = await req.json() as { treeId?: string, plan?: string }
    if (!treeId || !/^[0-9a-f-]{36}$/i.test(treeId)) return json(400, { error: 'Falta la familia' })
    if (plan !== 'anual' && plan !== 'mensual') return json(400, { error: 'Plan inválido' })

    // Solo alguien de esa familia puede pagarla.
    const planRes = await fetch(`${supabaseUrl}/rest/v1/rpc/family_plan`, {
      method: 'POST',
      headers: { apikey: anonKey, Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_tree: treeId }),
    })
    const planInfo = planRes.ok ? await planRes.json() : null
    if (!planInfo) return json(403, { error: 'No perteneces a esta familia' })

    const appUrl = (Deno.env.get('APP_URL') || 'https://applefamilytree.com').replace(/\/$/, '')
    const coupon = Deno.env.get('STRIPE_COUPON_FUNDADORES')
    const p = new URLSearchParams()
    p.set('mode', plan === 'anual' ? 'payment' : 'subscription')
    p.set('line_items[0][price]', plan === 'anual' ? priceAnual : priceMensual)
    p.set('line_items[0][quantity]', '1')
    p.set('client_reference_id', treeId)
    p.set('metadata[tree_id]', treeId)
    p.set('metadata[plan]', plan)
    p.set('metadata[user_id]', user.id)
    p.set('locale', 'es')
    p.set('success_url', `${appUrl}/?plus=gracias`)
    p.set('cancel_url', `${appUrl}/?plus=cancelado`)
    if (user.email) p.set('customer_email', user.email)
    if (plan === 'anual') {
      p.append('payment_method_types[]', 'card')
      p.append('payment_method_types[]', 'oxxo')
      p.set('payment_intent_data[metadata][tree_id]', treeId)
      if (coupon) { p.set('discounts[0][coupon]', coupon); p.set('metadata[founding]', '1') }
      else p.set('allow_promotion_codes', 'true')
    } else {
      p.set('subscription_data[metadata][tree_id]', treeId)
      p.set('subscription_data[metadata][user_id]', user.id)
      p.set('allow_promotion_codes', 'true')
    }

    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: p.toString(),
    })
    const data = await res.json()
    if (!res.ok) return json(502, { error: data?.error?.message || 'No se pudo abrir el pago' })
    return json(200, { url: data.url })
  } catch (e) {
    return json(500, { error: e instanceof Error ? e.message : 'Error' })
  }
})
