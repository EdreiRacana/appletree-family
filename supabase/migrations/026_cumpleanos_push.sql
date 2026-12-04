-- =============================================================================
-- 026 — Aviso del día del cumpleaños (campanita + push al celular)
-- =============================================================================
-- Cada mañana (GitHub Actions, .github/workflows/cumpleanos.yml, ~8:00 a. m.
-- de Ciudad de México) se llama avisos_cumpleanos_hoy(). Por cada persona del
-- árbol que cumple años HOY, a cada familiar con cuenta le llega:
--   • vivo:   "🎂 Hoy cumple Lucía 8 años" — "¡Felicítala!"
--   • finado: "🕯️ Hoy Esau habría cumplido 73 años"
--   • a la propia persona: "🎉 ¡Feliz cumpleaños de parte de AppleFamily!"
-- La notificación se guarda en public.notifications (type 'birthday',
-- action 'open_member', related_id = la manzana), así que el disparador de
-- push que ya existe (020) la manda al celular de quien lo tenga activado.
--
-- • 29 de febrero: en años no bisiestos se avisa el 28 de febrero.
-- • Idempotente: si se corre dos veces el mismo día no repite avisos
--   (tabla cumple_avisos_enviados).
-- • Respeta notification_prefs.birthday_enabled (activo por defecto).
-- • No toca el árbol de ejemplo.
-- • Solo la usa el servidor (conexión directa SUPABASE_DB_URL); la app no.
-- Se puede correr esta migración más de una vez sin problema.
-- =============================================================================

-- 1. Registro de avisos ya enviados (para no repetir) -------------------------
CREATE TABLE IF NOT EXISTS public.cumple_avisos_enviados (
  dia        DATE        NOT NULL,
  user_id    UUID        NOT NULL,
  clave      TEXT        NOT NULL,   -- 'yo' o el festejado (cuenta o manzana)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (dia, user_id, clave)
);
ALTER TABLE public.cumple_avisos_enviados ENABLE ROW LEVEL SECURITY;
-- Sin políticas: nadie desde la app puede leerla ni escribirla.
REVOKE ALL ON public.cumple_avisos_enviados FROM anon, authenticated;

-- 2. ¿Hoy es su cumpleaños? (29-feb → 28-feb en años no bisiestos) -----------
CREATE OR REPLACE FUNCTION public._cumple_es_hoy(d DATE, hoy DATE)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $$
  SELECT d IS NOT NULL AND d < hoy AND (
    (extract(month FROM d) = extract(month FROM hoy) AND extract(day FROM d) = extract(day FROM hoy))
    OR (extract(month FROM d) = 2 AND extract(day FROM d) = 29
        AND extract(month FROM hoy) = 2 AND extract(day FROM hoy) = 28
        AND NOT ((extract(year FROM hoy)::int % 4 = 0 AND extract(year FROM hoy)::int % 100 <> 0)
                 OR extract(year FROM hoy)::int % 400 = 0))
  )
$$;

-- 3. Crea los avisos del día. Devuelve cuántos se crearon. --------------------
CREATE OR REPLACE FUNCTION public.avisos_cumpleanos_hoy(
  p_today DATE DEFAULT (now() AT TIME ZONE 'America/Mexico_City')::date
)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_n INTEGER;
BEGIN
  WITH festejados AS (
    SELECT m.id AS member_id, m.tree_id, m.user_id AS festejado_uid,
           COALESCE(NULLIF(trim(m.first_name), ''), 'un familiar') AS nombre,
           extract(year FROM p_today)::int - extract(year FROM m.date_of_birth)::int AS edad,
           m.date_of_death IS NOT NULL AS finado,
           -- to_jsonb: no falla aunque la columna gender no exista
           lower(COALESCE(to_jsonb(m)->>'gender', '')) AS genero
    FROM public.members m
    WHERE m.tree_id IS NOT NULL
      AND m.tree_id <> '00000000-0000-0000-0000-000000000001'
      AND public._cumple_es_hoy(m.date_of_birth, p_today)
  ),
  candidatos AS (
    SELECT DISTINCT ON (x.user_id, x.clave) x.*
    FROM (
      SELECT r.user_id, f.tree_id, f.member_id,
             CASE WHEN NOT f.finado AND r.user_id = f.festejado_uid THEN 'yo'
                  ELSE COALESCE(f.festejado_uid::text, f.member_id::text) END AS clave,
             CASE
               WHEN NOT f.finado AND r.user_id = f.festejado_uid
                 THEN '🎉 ¡Feliz cumpleaños de parte de AppleFamily!'
               WHEN f.finado AND f.edad > 0
                 THEN '🕯️ Hoy ' || f.nombre || ' habría cumplido ' || f.edad || CASE WHEN f.edad = 1 THEN ' año' ELSE ' años' END
               WHEN f.finado
                 THEN '🕯️ Hoy recordamos el cumpleaños de ' || f.nombre
               ELSE '🎂 Hoy cumple ' || f.nombre || ' ' || f.edad || CASE WHEN f.edad = 1 THEN ' año' ELSE ' años' END
             END AS title,
             CASE
               WHEN NOT f.finado AND r.user_id = f.festejado_uid
                 THEN 'Hoy cumples ' || f.edad || CASE WHEN f.edad = 1 THEN ' año' ELSE ' años' END || '. ¡Que lo disfrutes con tu familia!'
               WHEN f.finado THEN 'Un buen día para compartir un recuerdo.'
               WHEN f.genero IN ('female', 'f', 'mujer') THEN '¡Felicítala!'
               WHEN f.genero IN ('male', 'm', 'hombre') THEN '¡Felicítalo!'
               ELSE '¡Mándale una felicitación!'
             END AS body
      FROM festejados f
      JOIN public.members r ON r.tree_id = f.tree_id AND r.user_id IS NOT NULL
      LEFT JOIN public.notification_prefs np ON np.user_id = r.user_id
      WHERE COALESCE(np.birthday_enabled, TRUE)
    ) x
    ORDER BY x.user_id, x.clave, x.tree_id, x.member_id
  ),
  nuevos AS (
    INSERT INTO public.cumple_avisos_enviados (dia, user_id, clave)
    SELECT p_today, c.user_id, c.clave FROM candidatos c
    ON CONFLICT DO NOTHING
    RETURNING user_id, clave
  )
  INSERT INTO public.notifications (user_id, tree_id, type, title, body, action, related_id)
  SELECT c.user_id, c.tree_id, 'birthday', c.title, c.body, 'open_member', c.member_id
  FROM candidatos c
  JOIN nuevos n ON n.user_id = c.user_id AND n.clave = c.clave;

  GET DIAGNOSTICS v_n = ROW_COUNT;

  -- Limpieza: el registro solo necesita los últimos días.
  DELETE FROM public.cumple_avisos_enviados WHERE dia < p_today - 30;

  RETURN v_n;
END;
$$;

REVOKE ALL ON FUNCTION public.avisos_cumpleanos_hoy(DATE) FROM PUBLIC, anon, authenticated;
