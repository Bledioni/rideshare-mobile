-- Java 12 · Një vend, një pranim i sigurt
-- Mund të ekzekutohet edhe pa schema-java11.sql: pranimi punon vetë, kurse
-- njoftimi shtohet vetëm nëse tabela e javës 11 ekziston.
-- Vetëm në databazën e laboratorit. Nuk fshin të dhëna dhe nuk krijon tabela.

-- Rrjeta e fundit kundër vendeve negative, edhe jashtë aplikacionit.
-- Nëse schema-java10.sql e ka shtuar tashmë të njëjtin kufizim, nuk krijohet
-- kopje e dytë. Kontrollohet vetë definicioni, jo vetëm emri.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    WHERE c.conrelid = 'udhetimet'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%vende >= 0%'
  ) THEN
    ALTER TABLE udhetimet
      ADD CONSTRAINT udhetimet_vende_jo_negative CHECK (vende >= 0);
  END IF;
END $$;

-- I njëjti funksion i pranimit me kontrolle të plota:
-- 1) hyrja e pavlefshme refuzohet para çdo ndryshimi;
-- 2) vetëm shoferi pronar (nga sesioni) e kryen pranimin;
-- 3) statusi dhe vendet ndryshojnë në të njëjtin transaksion, me rreshtin
--    e udhëtimit të bllokuar (FOR UPDATE), prandaj dy pranime të njëkohshme
--    për vendin e fundit nuk mund të kalojnë të dyja;
-- 4) përsëritja e së njëjtës kërkesë nuk konsumon vend tjetër;
-- 5) njoftimi i udhëtarit krijohet vetëm kur pranimi ruhet vërtet.
-- Kthen: 'pranuar' | 'tashme_pranuar' | 'pa_vende' | 'ndaluar' | 'nuk_u_gjet'
CREATE OR REPLACE FUNCTION prano_kerkesen(p_kerkese_id BIGINT, p_shofer_id TEXT)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_udhetim_id TEXT;
  v_udhetar_id TEXT;
  v_shofer_id TEXT;
  v_vende INT;
  v_statusi TEXT;
BEGIN
  IF p_kerkese_id IS NULL THEN RETURN 'nuk_u_gjet'; END IF;
  IF p_shofer_id IS NULL OR p_shofer_id = '' THEN RETURN 'ndaluar'; END IF;

  SELECT udhetim_id, udhetar_id INTO v_udhetim_id, v_udhetar_id
  FROM kerkesat WHERE id = p_kerkese_id;
  IF NOT FOUND THEN RETURN 'nuk_u_gjet'; END IF;

  -- Rendi i bllokimit është gjithmonë udhëtimi pastaj kërkesa, që dy pranime
  -- të njëkohshme të mos krijojnë deadlock.
  SELECT shofer_id, vende INTO v_shofer_id, v_vende
  FROM udhetimet WHERE id = v_udhetim_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'nuk_u_gjet'; END IF;
  IF v_shofer_id IS DISTINCT FROM p_shofer_id THEN RETURN 'ndaluar'; END IF;

  SELECT statusi INTO v_statusi
  FROM kerkesat WHERE id = p_kerkese_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'nuk_u_gjet'; END IF;
  IF v_statusi = 'pranuar' THEN RETURN 'tashme_pranuar'; END IF;
  IF v_vende <= 0 THEN RETURN 'pa_vende'; END IF;

  UPDATE udhetimet SET vende = vende - 1 WHERE id = v_udhetim_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Vendet e udhëtimit nuk u përditësuan.'; END IF;

  UPDATE kerkesat SET statusi = 'pranuar', ndryshuar_me = NOW()
  WHERE id = p_kerkese_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Statusi i kërkesës nuk u ruajt.'; END IF;

  -- Njoftimet janë puna e javës 11 dhe nuk janë kusht për javën 12.
  -- Nëse tabela mungon, pranimi ruhet gjithsesi pa njoftim.
  IF to_regclass('public.njoftimet') IS NOT NULL THEN
    INSERT INTO njoftimet (kerkes_id, marresi_id, lloji)
    VALUES (p_kerkese_id, v_udhetar_id, 'kerkese_pranuar')
    ON CONFLICT (kerkes_id, marresi_id, lloji) DO NOTHING;
  END IF;

  RETURN 'pranuar';
END;
$$;

SELECT id, vende, shofer_id FROM udhetimet ORDER BY id;
