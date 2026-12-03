import "server-only";
import { getSql } from "./db";
import { idNumerikEVlefshme, type StatusiKerkeses } from "./kerkesat";

export type LlojiNjoftimit = "kerkese_pranuar" | "kerkese_refuzuar";

export type Njoftim = {
  id: string;
  kerkesId: string;
  udhetimId: string;
  lloji: LlojiNjoftimit;
  statusi: StatusiKerkeses;
  nisja: string;
  destinacioni: string;
  ora: string;
  shoferi: string;
  udhetari: string;
  krijuarMe: string;
  lexuarMe: string | null;
};

export type ListaNjoftimeve = {
  njoftimet: Njoftim[];
  palexuar: number;
};

const MAX_NJOFTIME = 50;

type RreshtNjoftimi = {
  id: string | number;
  kerkes_id: string | number;
  udhetim_id: string | number;
  lloji: LlojiNjoftimit;
  statusi: StatusiKerkeses;
  nisja: string;
  destinacioni: string;
  ora: string;
  shoferi: string;
  udhetari: string;
  created_at: string | Date;
  read_at: string | Date | null;
};

function njoftim(r: RreshtNjoftimi): Njoftim {
  return {
    id: String(r.id),
    kerkesId: String(r.kerkes_id),
    udhetimId: String(r.udhetim_id),
    lloji: r.lloji,
    statusi: r.statusi,
    nisja: r.nisja,
    destinacioni: r.destinacioni,
    ora: r.ora,
    shoferi: r.shoferi,
    udhetari: r.udhetari,
    krijuarMe: new Date(r.created_at).toISOString(),
    lexuarMe: r.read_at ? new Date(r.read_at).toISOString() : null,
  };
}

/**
 * Leximi është vetëm SELECT: nuk krijon dhe nuk ndryshon njoftime.
 * Filtri marresi_id vjen nga sesioni, prandaj njoftimet e tjetrit nuk kthehen.
 */
export async function lexoNjoftimet(githubId: string): Promise<ListaNjoftimeve> {
  const sql = getSql();
  const [rreshtat, numri] = await Promise.all([
    sql`
      SELECT n.id, n.kerkes_id, n.lloji, n.created_at, n.read_at,
        k.udhetim_id, k.statusi, u.nisja, u.destinacioni, u.ora,
        COALESCE(ps.emri, 'Shoferi') AS shoferi,
        COALESCE(pu.emri, 'Udhëtar') AS udhetari
      FROM njoftimet n
      JOIN kerkesat k ON k.id = n.kerkes_id
      JOIN udhetimet u ON u.id = k.udhetim_id
      LEFT JOIN profilet ps ON ps.github_id = u.shofer_id
      LEFT JOIN profilet pu ON pu.github_id = k.udhetar_id
      WHERE n.marresi_id = ${githubId}
      ORDER BY n.created_at DESC, n.id DESC
      LIMIT ${MAX_NJOFTIME}
    `,
    sql`
      SELECT COUNT(*)::int AS palexuar
      FROM njoftimet
      WHERE marresi_id = ${githubId} AND read_at IS NULL
    `,
  ]);
  return {
    njoftimet: (rreshtat as RreshtNjoftimi[]).map(njoftim),
    palexuar: Number(numri[0]?.palexuar ?? 0),
  };
}

/** Një njoftim lexohet vetëm nëse marrësi përputhet me sesionin. */
export async function lexoNjoftimin(id: string, githubId: string): Promise<Njoftim | null> {
  if (!idNumerikEVlefshme(id)) return null;
  const sql = getSql();
  const rows = await sql`
    SELECT n.id, n.kerkes_id, n.lloji, n.created_at, n.read_at,
      k.udhetim_id, k.statusi, u.nisja, u.destinacioni, u.ora,
      COALESCE(ps.emri, 'Shoferi') AS shoferi,
      COALESCE(pu.emri, 'Udhëtar') AS udhetari
    FROM njoftimet n
    JOIN kerkesat k ON k.id = n.kerkes_id
    JOIN udhetimet u ON u.id = k.udhetim_id
    LEFT JOIN profilet ps ON ps.github_id = u.shofer_id
    LEFT JOIN profilet pu ON pu.github_id = k.udhetar_id
    WHERE n.id = ${id} AND n.marresi_id = ${githubId}
    LIMIT 1
  `;
  return rows[0] ? njoftim(rows[0] as RreshtNjoftimi) : null;
}

export type RezultatiLeximit =
  | { rezultati: "lexuar"; njoftim: Njoftim }
  | { rezultati: "nuk_u_gjet" }
  | { rezultati: "fushe" };

/**
 * Shënimi si i lexuar është idempotent dhe prek vetëm njoftimin e marrësit
 * të sesionit. Nuk ndryshon kërkesën dhe nuk prek vendet e udhëtimit.
 */
export async function shenoNjoftiminLexuar(
  id: string,
  githubId: string,
): Promise<RezultatiLeximit> {
  if (!idNumerikEVlefshme(id)) return { rezultati: "fushe" };
  const sql = getSql();
  const rows = await sql`
    UPDATE njoftimet
    SET read_at = COALESCE(read_at, NOW())
    WHERE id = ${id} AND marresi_id = ${githubId}
    RETURNING id
  `;
  if (!rows[0]) return { rezultati: "nuk_u_gjet" };
  const njoftimIRi = await lexoNjoftimin(id, githubId);
  return njoftimIRi
    ? { rezultati: "lexuar", njoftim: njoftimIRi }
    : { rezultati: "nuk_u_gjet" };
}

export type DetajetKerkeses = {
  id: string;
  statusi: StatusiKerkeses;
  udhetimId: string;
  udhetari: string;
  shoferi: string;
  nisja: string;
  destinacioni: string;
  ora: string;
  vendtakimi: string;
  vende: number;
  krijuarMe: string;
  ndryshuarMe: string;
  roli: "udhetar" | "shofer";
};

/**
 * Hapja e kërkesës nga ID-ja e ruajtur. Serveri lejon vetëm udhëtarin e asaj
 * kërkese ose shoferin pronar të udhëtimit; çdo palë tjetër merr null.
 */
export async function lexoKerkesen(
  kerkeseId: string,
  githubId: string,
): Promise<DetajetKerkeses | null> {
  if (!idNumerikEVlefshme(kerkeseId)) return null;
  const sql = getSql();
  const rows = await sql`
    SELECT k.id, k.statusi, k.udhetim_id, k.udhetar_id, k.krijuar_me, k.ndryshuar_me,
      u.shofer_id, u.nisja, u.destinacioni, u.ora, u.vendtakimi, u.vende,
      COALESCE(pu.emri, 'Udhëtar') AS udhetari,
      COALESCE(ps.emri, 'Shoferi') AS shoferi
    FROM kerkesat k
    JOIN udhetimet u ON u.id = k.udhetim_id
    LEFT JOIN profilet pu ON pu.github_id = k.udhetar_id
    LEFT JOIN profilet ps ON ps.github_id = u.shofer_id
    WHERE k.id = ${kerkeseId}
      AND (k.udhetar_id = ${githubId} OR u.shofer_id = ${githubId})
    LIMIT 1
  `;
  const r = rows[0];
  if (!r) return null;
  return {
    id: String(r.id),
    statusi: r.statusi,
    udhetimId: String(r.udhetim_id),
    udhetari: r.udhetari,
    shoferi: r.shoferi,
    nisja: r.nisja,
    destinacioni: r.destinacioni,
    ora: r.ora,
    vendtakimi: r.vendtakimi,
    vende: Number(r.vende),
    krijuarMe: new Date(r.krijuar_me).toISOString(),
    ndryshuarMe: new Date(r.ndryshuar_me).toISOString(),
    roli: String(r.udhetar_id) === githubId ? "udhetar" : "shofer",
  };
}
