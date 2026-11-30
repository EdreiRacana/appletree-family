-- 025 — Familia Plus (plan de pago por familia: uno paga y todo el árbol lo tiene)
--
-- • trees.plan_until   hasta cuándo está pagado (anual: +1 año por pago;
--                      mensual: hasta el fin del periodo que cobró Stripe).
-- • trees.trial_until  prueba gratis de Plus (14 días al crear una familia;
--                      las familias que ya existen reciben 30 días de lanzamiento).
-- • plan_payments      cada pago confirmado por Stripe (evita contarlo dos veces).
-- • Límite gratis: 200 fotos por familia (álbumes + fotos de historias).
--   Con Plus: sin límite.
-- • apply_plan_payment() solo la usa el servidor (aviso de pago de Stripe).

ALTER TABLE public.trees ADD COLUMN IF NOT EXISTS plan_until TIMESTAMPTZ;
ALTER TABLE public.trees ADD COLUMN IF NOT EXISTS trial_until TIMESTAMPTZ;
ALTER TABLE public.trees ADD COLUMN IF NOT EXISTS plan_kind TEXT;            -- 'anual' | 'mensual'
ALTER TABLE public.trees ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT;
ALTER TABLE public.trees ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT;
ALTER TABLE public.trees ADD COLUMN IF NOT EXISTS founding_family BOOLEAN NOT NULL DEFAULT FALSE;

-- Lanzamiento: las familias que ya existen tienen 30 días de Plus de regalo.
UPDATE public.trees SET trial_until = now() + INTERVAL '30 days'
WHERE trial_until IS NULL AND id <> '00000000-0000-0000-0000-000000000001';

-- Familias nuevas: 14 días de prueba.
CREATE OR REPLACE FUNCTION public.trg_tree_trial()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.trial_until IS NULL THEN NEW.trial_until := now() + INTERVAL '14 days'; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_tree_trial ON public.trees;
CREATE TRIGGER trg_tree_trial BEFORE INSERT ON public.trees
  FOR EACH ROW EXECUTE FUNCTION public.trg_tree_trial();

CREATE TABLE IF NOT EXISTS public.plan_payments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id     UUID NOT NULL REFERENCES public.trees(id) ON DELETE CASCADE,
  provider    TEXT NOT NULL DEFAULT 'stripe',
  provider_ref TEXT NOT NULL UNIQUE,         -- id del pago/factura en Stripe
  kind        TEXT NOT NULL,                 -- 'anual' | 'mensual'
  amount      NUMERIC(12, 2),
  currency    TEXT,
  paid_by     UUID,
  paid_until  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.plan_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS plan_payments_admin_read ON public.plan_payments;
CREATE POLICY plan_payments_admin_read ON public.plan_payments FOR SELECT TO authenticated
  USING (public.is_tree_admin(tree_id));

CREATE OR REPLACE FUNCTION public.tree_is_plus(p_tree UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.trees t WHERE t.id = p_tree
                 AND (t.plan_until > now() OR t.trial_until > now()))
$$;
GRANT EXECUTE ON FUNCTION public.tree_is_plus(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public._tree_photo_count(p_tree UUID)
RETURNS INT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT ((SELECT count(*) FROM public.photos WHERE tree_id = p_tree)
        + (SELECT count(*) FROM public.activities WHERE tree_id = p_tree AND image_url IS NOT NULL AND image_url <> ''))::INT
$$;
REVOKE ALL ON FUNCTION public._tree_photo_count(UUID) FROM PUBLIC, anon;

-- Estado del plan para la app (cualquier familiar del árbol lo puede ver).
CREATE OR REPLACE FUNCTION public.family_plan(p_tree UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.trees%ROWTYPE;
BEGIN
  IF NOT (public.is_tree_member(p_tree) OR EXISTS (SELECT 1 FROM public.trees x WHERE x.id = p_tree AND x.owner_id = auth.uid())) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO t FROM public.trees WHERE id = p_tree;
  RETURN jsonb_build_object(
    'is_plus', (t.plan_until > now() OR t.trial_until > now()),
    'paid_until', t.plan_until,
    'trial_until', t.trial_until,
    'plan_kind', t.plan_kind,
    'founding', t.founding_family,
    'photos_used', public._tree_photo_count(p_tree),
    'photos_limit', 200
  );
END;
$$;
GRANT EXECUTE ON FUNCTION public.family_plan(UUID) TO authenticated;

-- Límite de fotos del plan gratis.
CREATE OR REPLACE FUNCTION public.guard_free_photo_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- (IF anidados: en la tabla photos no existe image_url)
  IF TG_TABLE_NAME = 'activities' THEN
    IF COALESCE(to_jsonb(NEW)->>'image_url', '') = '' THEN RETURN NEW; END IF;
    IF TG_OP = 'UPDATE' THEN
      IF COALESCE(to_jsonb(OLD)->>'image_url', '') <> '' THEN RETURN NEW; END IF;
    END IF;
  END IF;
  IF NEW.tree_id = '00000000-0000-0000-0000-000000000001' OR public.tree_is_plus(NEW.tree_id) THEN RETURN NEW; END IF;
  IF public._tree_photo_count(NEW.tree_id) >= 200 THEN
    RAISE EXCEPTION 'LIMITE_FOTOS_GRATIS: Su familia ya guardó 200 fotos. Con Familia Plus pueden seguir sin límite.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_free_photo_limit ON public.photos;
CREATE TRIGGER trg_free_photo_limit BEFORE INSERT ON public.photos
  FOR EACH ROW EXECUTE FUNCTION public.guard_free_photo_limit();
DROP TRIGGER IF EXISTS trg_free_photo_limit ON public.activities;
CREATE TRIGGER trg_free_photo_limit BEFORE INSERT OR UPDATE OF image_url ON public.activities
  FOR EACH ROW EXECUTE FUNCTION public.guard_free_photo_limit();

-- Pago confirmado por Stripe (lo llama la función stripe-webhook con la llave
-- de servidor). Si el mismo pago llega dos veces, solo cuenta una.
--   anual:   suma 1 año a partir de hoy o de donde ya estaba pagado.
--   mensual: queda pagado hasta p_until (fin del periodo de la factura).
CREATE OR REPLACE FUNCTION public.apply_plan_payment(
  p_tree UUID, p_ref TEXT, p_kind TEXT, p_until TIMESTAMPTZ DEFAULT NULL,
  p_amount NUMERIC DEFAULT NULL, p_currency TEXT DEFAULT NULL, p_user UUID DEFAULT NULL,
  p_customer TEXT DEFAULT NULL, p_subscription TEXT DEFAULT NULL, p_founding BOOLEAN DEFAULT FALSE
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_until TIMESTAMPTZ; v_base TIMESTAMPTZ;
BEGIN
  IF p_kind NOT IN ('anual', 'mensual') THEN RAISE EXCEPTION 'Tipo de plan desconocido: %', p_kind; END IF;
  PERFORM 1 FROM public.trees WHERE id = p_tree FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Familia no encontrada'; END IF;
  IF EXISTS (SELECT 1 FROM public.plan_payments WHERE provider_ref = p_ref) THEN
    RETURN jsonb_build_object('ok', true, 'duplicate', true);
  END IF;
  SELECT GREATEST(COALESCE(plan_until, now()), now()) INTO v_base FROM public.trees WHERE id = p_tree;
  v_until := CASE WHEN p_kind = 'anual' THEN v_base + INTERVAL '1 year'
                  ELSE GREATEST(COALESCE(p_until, now() + INTERVAL '1 month'), v_base) END;
  INSERT INTO public.plan_payments (tree_id, provider_ref, kind, amount, currency, paid_by, paid_until)
  VALUES (p_tree, p_ref, p_kind, p_amount, p_currency, p_user, v_until);
  UPDATE public.trees SET
    plan_until = v_until,
    plan_kind = p_kind,
    stripe_customer_id = COALESCE(p_customer, stripe_customer_id),
    stripe_subscription_id = COALESCE(p_subscription, stripe_subscription_id),
    founding_family = founding_family OR COALESCE(p_founding, FALSE)
  WHERE id = p_tree;
  RETURN jsonb_build_object('ok', true, 'paid_until', v_until);
END;
$$;
REVOKE ALL ON FUNCTION public.apply_plan_payment(UUID, TEXT, TEXT, TIMESTAMPTZ, NUMERIC, TEXT, UUID, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.apply_plan_payment(UUID, TEXT, TEXT, TIMESTAMPTZ, NUMERIC, TEXT, UUID, TEXT, TEXT, BOOLEAN) TO service_role;
  END IF;
END $$;
