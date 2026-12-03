// Java 11 · prova e serverit për njoftimet e ruajtura.
// Ekzekuto pas schema-java11.sql:
//   node --env-file=.env scripts/prova-njoftimeve.mjs
// Krijon vetëm rreshta fiktivë me ID "PROVA-J11-*" dhe i fshin në fund.
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);
const SHOFER = "PROVA-J11-SHOFER", U1 = "PROVA-J11-U1", U2 = "PROVA-J11-U2", UDH = "PROVA-J11";
let deshtime = 0;
const prit = (emri, marre, pritur) => {
  const ok = marre === pritur;
  if (!ok) deshtime++;
  console.log(`${ok ? "✔" : "✘"} ${emri}: ${marre}${ok ? "" : ` (pritej ${pritur})`}`);
};

async function pastro() {
  await sql`DELETE FROM udhetimet WHERE id = ${UDH}`;
  await sql`DELETE FROM profilet WHERE github_id IN (${SHOFER}, ${U1}, ${U2})`;
}

try {
  await pastro();
  await sql`INSERT INTO profilet (github_id, emri, roli) VALUES
    (${SHOFER}, 'Shofer prove', 'shofer'), (${U1}, 'Udhëtar 1', 'udhetar'), (${U2}, 'Udhëtar 2', 'udhetar')`;
  await sql`INSERT INTO udhetimet (id, nisja, destinacioni, ora, vendtakimi, vende, shofer_id)
    VALUES (${UDH}, 'Prova', 'AAB', '08:15', 'Prova', 2, ${SHOFER})`;
  const [kerkesa] = await sql`
    INSERT INTO kerkesat (udhetim_id, udhetar_id) VALUES (${UDH}, ${U1}) RETURNING id`;

  const prano = async (id, shofer = SHOFER) =>
    (await sql`SELECT prano_kerkesen(${id}::bigint, ${shofer}) AS r`)[0].r;

  prit("Pranimi i parë", await prano(kerkesa.id), "pranuar");

  const njoftimet = await sql`
    SELECT id, marresi_id, lloji, read_at FROM njoftimet WHERE kerkes_id = ${kerkesa.id}`;
  prit("U krijua vetëm një njoftim", njoftimet.length, 1);
  prit("Marrësi është udhëtari", njoftimet[0]?.marresi_id, U1);
  prit("Lloji i njoftimit", njoftimet[0]?.lloji, "kerkese_pranuar");
  prit("Njoftimi fillon i palexuar", njoftimet[0]?.read_at, null);

  const perShoferin = await sql`
    SELECT COUNT(*)::int AS n FROM njoftimet
    WHERE kerkes_id = ${kerkesa.id} AND marresi_id = ${SHOFER}`;
  prit("Shoferi nuk merr njoftim për veten", perShoferin[0].n, 0);

  // Filtri i listës: vetëm marrësi i njoftimit e sheh atë.
  const perU1 = await sql`SELECT COUNT(*)::int AS n FROM njoftimet WHERE marresi_id = ${U1}`;
  const perU2 = await sql`SELECT COUNT(*)::int AS n FROM njoftimet WHERE marresi_id = ${U2}`;
  prit("Lista e U1 përmban njoftimin", perU1[0].n, 1);
  prit("Lista e U2 nuk e përmban njoftimin e U1", perU2[0].n, 0);

  prit("Pranimi i përsëritur", await prano(kerkesa.id), "tashme_pranuar");
  const pasPerseritjes = await sql`
    SELECT COUNT(*)::int AS n FROM njoftimet WHERE kerkes_id = ${kerkesa.id}`;
  prit("Përsëritja nuk krijon njoftim të dytë", pasPerseritjes[0].n, 1);

  const lexuarNgaTjetri = await sql`
    UPDATE njoftimet SET read_at = COALESCE(read_at, NOW())
    WHERE id = ${njoftimet[0].id} AND marresi_id = ${U2}
    RETURNING id`;
  prit("Përdoruesi tjetër nuk e shënon si të lexuar", lexuarNgaTjetri.length, 0);

  const lexuar = await sql`
    UPDATE njoftimet SET read_at = COALESCE(read_at, NOW())
    WHERE id = ${njoftimet[0].id} AND marresi_id = ${U1}
    RETURNING read_at`;
  prit("Marrësi e shënon si të lexuar", lexuar.length, 1);

  const perseri = await sql`
    UPDATE njoftimet SET read_at = COALESCE(read_at, NOW())
    WHERE id = ${njoftimet[0].id} AND marresi_id = ${U1}
    RETURNING read_at`;
  prit("Leximi i përsëritur nuk e ndryshon kohën",
    String(perseri[0].read_at), String(lexuar[0].read_at));

  const palexuar = await sql`
    SELECT COUNT(*)::int AS n FROM njoftimet
    WHERE marresi_id = ${U1} AND read_at IS NULL`;
  prit("Numri i palexuar është 0", palexuar[0].n, 0);

  const vende = await sql`SELECT vende FROM udhetimet WHERE id = ${UDH}`;
  prit("Leximi nuk i ndryshoi vendet", Number(vende[0].vende), 1);
} finally {
  await pastro();
}
console.log(deshtime === 0 ? "\nTë gjitha provat kaluan." : `\n${deshtime} prova dështuan.`);
process.exit(deshtime === 0 ? 0 : 1);
