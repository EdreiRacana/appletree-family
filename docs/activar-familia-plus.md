# Activar los pagos de Familia Plus

Familia Plus ya está programado. Para que se pueda cobrar hacen falta estos pasos
(una sola vez). Primero hazlo en **modo de prueba** de Stripe; cuando funcione,
repítelo en modo real.

> ⚠️ Las llaves de Stripe (`sk_…`, `whsec_…`) **nunca** se pegan en el chat ni en
> el código: solo en Supabase → Edge Functions → Secrets.

## 1. Base de datos
En Supabase → SQL Editor, pega y corre `supabase/migrations/025_familia_plus.sql`.
- Las familias que ya existen reciben **30 días de Plus de regalo** (lanzamiento).
- Las familias nuevas reciben **14 días de prueba**.
- El plan gratis guarda hasta **200 fotos** por familia.

## 2. Cuenta de Stripe
1. Crea tu cuenta en stripe.com (México) y completa los datos de tu negocio y tu cuenta bancaria.
2. En **Settings → Payment methods**, activa **OXXO**.

## 3. Productos y precios (Stripe → Product catalog → Add product)
Crea un producto "Familia Plus" con dos precios:
| Precio | Tipo | Monto |
|---|---|---|
| Anual | **One-off** (pago único) | $899 MXN |
| Mensual | **Recurring**, monthly | $99 MXN |

Copia el id de cada precio (empieza con `price_…`).

**Oferta de lanzamiento ($599 el primer año):** en **Product catalog → Coupons**
crea un cupón de **$300 MXN de descuento**, duración *Once*. Copia su id.

## 4. Secretos en Supabase (Edge Functions → Secrets)
| Nombre | Valor |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys → Secret key (`sk_…`) |
| `STRIPE_PRICE_ANUAL` | `price_…` del anual |
| `STRIPE_PRICE_MENSUAL` | `price_…` del mensual |
| `STRIPE_COUPON_FUNDADORES` | id del cupón (bórralo cuando termine la oferta) |
| `STRIPE_WEBHOOK_SECRET` | se obtiene en el paso 6 (`whsec_…`) |
| `APP_URL` | `https://applefamilytree.com` |

## 5. Subir las dos funciones (Supabase → Edge Functions → Deploy a new function → Via editor)
- **create-checkout**: pega `supabase/functions/create-checkout/index.ts`.
- **stripe-webhook**: pega `supabase/functions/stripe-webhook/index.ts` y **desactiva "Verify JWT"**
  (Stripe no inicia sesión; la función verifica la firma de Stripe).

## 6. Aviso de pagos (Stripe → Developers → Webhooks → Add endpoint)
- URL: `https://efsgxflltatbrbdvicxn.supabase.co/functions/v1/stripe-webhook`
- Eventos: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`
- Copia el **Signing secret** (`whsec_…`) a `STRIPE_WEBHOOK_SECRET` (paso 4).

## 7. Probar
En modo de prueba, abre la app → menú de familias → **✦ Familia Plus** → Activar.
Paga con la tarjeta de prueba `4242 4242 4242 4242` (cualquier fecha futura y CVC).
Al volver, la app muestra "¡Gracias!" y la familia queda con Plus.

## Cambiar precios después
- El cobro real lo deciden los precios de Stripe.
- Los montos que **se muestran** en la app están en `apps/web/src/lib/familyPlan.ts`
  (`PLUS_PRICES`, `FOUNDERS_OFFER`). Si cambias uno, cambia el otro.
