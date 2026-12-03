-- Java 11 · Përgjigjja bëhet njoftim personal
-- Ekzekuto pas schema-java05.sql, schema-java09.sql dhe schema-java10.sql,
-- vetëm në databazën e laboratorit. Nuk fshin të dhëna.

CREATE TABLE IF NOT EXISTS njoftimet (
  id BIGSERIAL PRIMARY KEY,
  kerkes_id BIGINT NOT NULL REFERENCES kerkesat(id) ON DELETE CASCADE,
  -- Marrësi vendoset nga serveri: udhëtari i asaj kërkese.
  marresi_id TEXT NOT NULL REFERENCES profilet(github_id) ON DELETE CASCADE,
  lloji TEXT NOT NULL CHECK (lloji IN ('kerkese_pranuar', 'kerkese_refuzuar')),
  -- Emrat ndjekin të dhënat minimale të detyrës: created_at dhe read_at.
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ,
  -- E njëjta përgjigje për të njëjtën kërkesë nuk krijon njoftim të dytë.
  CONSTRAINT njoftimet_kerkese_marresi_lloji_unike
    UNIQUE (kerkes_id, marresi_id, lloji)
);

-- Numri i palexuar lexohet shpesh për një marrës.
CREATE INDEX IF NOT EXISTS njoftimet_marresi_lexuar_idx
  ON njoftimet (marresi_id, read_at, created_at DESC);

-- Pranimi: statusi, vendet dhe njoftimi ndryshojnë së bashku.
-- Rreshti i udhëtimit bllokohet (FOR UPDATE), prandaj dy pranime të njëkohshme
-- radhiten. Përsëritja e së njëjtës kërkesë nuk e ul numrin dhe nuk krijon
-- njoftim të dytë (UNIQUE + ON CONFLICT DO NOTHING).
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
  SELECT udhetim_id, udhetar_id INTO v_udhetim_id, v_udhetar_id
  FROM kerkesat WHERE id = p_kerkese_id;
  IF NOT FOUND THEN RETURN 'nuk_u_gjet'; END IF;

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

  -- Marrësi është udhëtari i kërkesës, jo një fushë e dërguar nga telefoni.
  INSERT INTO njoftimet (kerkes_id, marresi_id, lloji)
  VALUES (p_kerkese_id, v_udhetar_id, 'kerkese_pranuar')
  ON CONFLICT (kerkes_id, marresi_id, lloji) DO NOTHING;

  RETURN 'pranuar';
END;
$$;

-- Për pranimet e vjetra që ekzistonin para këtij migrimi (opsionale, hiq komentet):
-- INSERT INTO njoftimet (kerkes_id, marresi_id, lloji, created_at)
-- SELECT id, udhetar_id, 'kerkese_pranuar', ndryshuar_me
-- FROM kerkesat WHERE statusi = 'pranuar'
-- ON CONFLICT (kerkes_id, marresi_id, lloji) DO NOTHING;

SELECT id, vende, shofer_id FROM udhetimet ORDER BY id;
