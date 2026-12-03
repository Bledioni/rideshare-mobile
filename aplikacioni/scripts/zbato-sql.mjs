// Zbaton një skedar .sql në Neon një deklaratë për herë.
// Përdorimi: node --env-file=.env scripts/zbato-sql.mjs schema-java11.sql
// Ndau deklaratat vetëm në `;` jashtë thonjëzave dhe blloqeve $$ ... $$.
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const skedari = process.argv[2];
if (!skedari) {
  console.error("Përdorimi: node --env-file=.env scripts/zbato-sql.mjs <skedari.sql>");
  process.exit(1);
}

function ndajDeklaratat(sql) {
  const deklaratat = [];
  let aktuale = "";
  let brendaDollar = false;
  let brendaQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    const next = sql[i + 1];

    if (!brendaDollar && !brendaQuote && c === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      aktuale += "\n";
      continue;
    }
    if (!brendaDollar && c === "'") {
      brendaQuote = !brendaQuote;
      aktuale += c;
      continue;
    }
    if (!brendaQuote && c === "$" && next === "$") {
      brendaDollar = !brendaDollar;
      aktuale += "$$";
      i++;
      continue;
    }
    if (!brendaDollar && !brendaQuote && c === ";") {
      if (aktuale.trim()) deklaratat.push(aktuale.trim());
      aktuale = "";
      continue;
    }
    aktuale += c;
  }

  if (aktuale.trim()) deklaratat.push(aktuale.trim());
  return deklaratat;
}

const sql = neon(process.env.DATABASE_URL);
const deklaratat = ndajDeklaratat(readFileSync(skedari, "utf8"));
console.log(`Po zbatohen ${deklaratat.length} deklarata nga ${skedari}…`);

for (const [i, deklarata] of deklaratat.entries()) {
  try {
    await sql.query(deklarata);
    console.log(`  ✔ ${i + 1}`);
  } catch (e) {
    console.error(`  ✘ ${i + 1}: ${e.message}`);
    process.exit(1);
  }
}

console.log("Migrimi përfundoi.");
