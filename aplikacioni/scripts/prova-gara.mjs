// Java 12 · prova e serverit për vendin e fundit dhe lejet.
// Ekzekuto pas schema-java12.sql:
//   node --env-file=.env scripts/prova-gara.mjs
// Krijon vetëm rreshta fiktivë me ID "PROVA-J12-*" dhe i fshin në fund.
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);
const SHOFER = "PROVA-J12-SHOFER", U1 = "PROVA-J12-U1", U2 = "PROVA-J12-U2", UDH = "PROVA-J12";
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
    VALUES (${UDH}, 'Prova', 'AAB', '08:15', 'Prova', 1, ${SHOFER})`;
  const [k1] = await sql`INSERT INTO kerkesat (udhetim_id, udhetar_id) VALUES (${UDH}, ${U1}) RETURNING id`;
  const [k2] = await sql`INSERT INTO kerkesat (udhetim_id, udhetar_id) VALUES (${UDH}, ${U2}) RETURNING id`;

  const prano = async (id, shofer = SHOFER) =>
    (await sql`SELECT prano_kerkesen(${id}::bigint, ${shofer}) AS r`)[0].r;

  // Hyrja e pavlefshme dhe përdoruesi i gabuar nuk ndryshojnë asgjë.
  prit("Udhëtari nuk mund të pranojë", await prano(k1.id, U1), "ndaluar");
  prit("Shofer tjetër nuk mund të pranojë", await prano(k1.id, U2), "ndaluar");
  prit("ID që nuk ekziston", await prano("999999999", SHOFER), "nuk_u_gjet");

  const vendePara = await sql`SELECT vende FROM udhetimet WHERE id = ${UDH}`;
  prit("Vendet nuk ndryshuan pas refuzimeve", Number(vendePara[0].vende), 1);

  // Dy pranime të ndryshme pa pritur përgjigjen e së parës.
  const [p1, p2] = await Promise.all([
    sql`SELECT prano_kerkesen(${k1.id}::bigint, ${SHOFER}) AS r`,
    sql`SELECT prano_kerkesen(${k2.id}::bigint, ${SHOFER}) AS r`,
  ]);
  const rezultatet = [p1[0].r, p2[0].r].sort();
  prit("Gara jep një pranim dhe një refuzim", rezultatet.join(","), "pa_vende,pranuar");

  const vendePas = await sql`SELECT vende FROM udhetimet WHERE id = ${UDH}`;
  prit("Vendet mbeten 0", Number(vendePas[0].vende), 0);

  const pranuar = await sql`
    SELECT COUNT(*)::int AS n FROM kerkesat
    WHERE udhetim_id = ${UDH} AND statusi = 'pranuar'`;
  prit("Vetëm një kërkesë u pranua", pranuar[0].n, 1);

  const njoftimet = await sql`
    SELECT COUNT(*)::int AS n FROM njoftimet n
    JOIN kerkesat k ON k.id = n.kerkes_id
    WHERE k.udhetim_id = ${UDH}`;
  prit("Vetëm fituesi mori njoftim", njoftimet[0].n, 1);

  // Përsëritja e fituesit nuk konsumon vend tjetër.
  const fituesi = p1[0].r === "pranuar" ? k1.id : k2.id;
  prit("Përsëritja e fituesit", await prano(fituesi), "tashme_pranuar");
  const vendeFund = await sql`SELECT vende FROM udhetimet WHERE id = ${UDH}`;
  prit("Vendet mbeten 0 pas përsëritjes", Number(vendeFund[0].vende), 0);
} finally {
  await pastro();
}
console.log(deshtime === 0 ? "\nTë gjitha provat kaluan." : `\n${deshtime} prova dështuan.`);
process.exit(deshtime === 0 ? 0 : 1);
