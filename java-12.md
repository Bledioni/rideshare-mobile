# RideShare — Java 12 · Një vend, një pranim i sigurt

## Çfarë u ndërtua

Pranimi i kërkesës u forcua në server dhe në databazë. Telefoni dërgon vetëm ID-në e kërkesës; përdoruesi vjen nga sesioni, pronari nga udhëtimi dhe numri i vendeve nuk pranohet nga klienti.

- **Hyrja:** ID-ja e kërkesës validohet si numër `BIGSERIAL` brenda intervalit të `bigint`. ID e pavlefshme kthehet me 400 para se të preket databaza; pa sesion kthehet 401.
- **Pronësia:** `POST /api/kerkesat/[id]/prano` thërret `prano_kerkesen`, i cili krahason `shofer_id` e udhëtimit me përdoruesin e sesionit. Udhëtari ose shofer tjetër merr 403 (`ndaluar`).
- **Statusi dhe vendet:** funksioni bllokon rreshtin e udhëtimit me `FOR UPDATE`, kontrollon statusin e kërkesës dhe vendet, pastaj i ndryshon të dyja në të njëjtin transaksion. Rendi i bllokimit është gjithmonë udhëtimi pastaj kërkesa.
- **Gara:** me 1 vend dhe dy kërkesa të ndryshme, dy pranime të njëkohshme radhiten në rreshtin e udhëtimit. Vetëm njëra kalon; tjetra kthen `pa_vende`. Vendet mbeten 0 dhe nuk bëhen negative.
- **Përsëritja:** e njëjta kërkesë e pranuar më parë kthen `tashme_pranuar` dhe nuk konsumon vend tjetër.
- **Gabimi:** `CHECK (vende >= 0)` mbetet rrjeta e fundit në tabelë. Nëse një `UPDATE` nuk prek rreshtin e pritur, funksioni ndalon me gabim dhe transaksioni nuk ruan gjysmën tjetër. Kur nuk ndryshon asnjë rresht, rezultati nuk trajtohet si sukses.
- **Njoftimi:** kur tabela e javës 11 ekziston, pranimi i vlefshëm krijon njoftimin e udhëtarit në të njëjtin transaksion; refuzimet nuk krijojnë njoftim. Nëse tabela mungon, pranimi punon vetë, sepse njoftimet nuk janë kusht për javën 12.

## Provat

### Rasti 1: Pranimi i vlefshëm

- **Hapat:** u ekzekutua `node --env-file=.env scripts/prova-njoftimeve.mjs`: udhëtim me 2 vende dhe një kërkesë në pritje; shoferi pronar pranoi; pastaj u përsërit e njëjta ID.
- **Pritshmëria:** statusi bëhet `pranuar`, vendet 2 → 1; përsëritja kthen `tashme_pranuar` dhe vendet mbeten 1.
- **Vëzhgimi:** Pranimi i parë ktheu `pranuar`; përsëritja ktheu `tashme_pranuar`; vendet mbetën 1 dhe u krijua vetëm një njoftim.

### Rasti 2: Serveri refuzon veprimin e palejuar

- **Hapat:** u provua në nivel serveri/databaze me udhëtarin, me një shofer tjetër dhe me ID që nuk ekziston; u kontrolluan vendet para dhe pas.
- **Pritshmëria:** udhëtari/shoferi tjetër marrin `ndaluar`; ID që nuk ekziston kthen `nuk_u_gjet`; asnjë rresht nuk ndryshon dhe vendet mbeten të njëjta.
- **Vëzhgimi:** Të dyja rastet e palejuara kthyen `ndaluar`, ID-ja me format të vlefshëm që nuk ekziston ktheu `nuk_u_gjet` dhe vendet mbetën 1. U nis edhe serveri i prodhimit lokalisht dhe u provuan rrugët me `curl`: `POST /api/kerkesat/abc/prano` ktheu 400, ID mbi intervalin e `bigint` ktheu 400, dhe ID e vlefshme pa sesion ktheu 401. I njëjti 401 erdhi edhe kur trupi përmbante `role`, `ownerId` dhe `vende`; rruga nuk i lexon ato fusha. Kodet 403 dhe 404 u provuan në funksionin e databazës, jo përmes HTTP me sesion real.

### Rasti 3: Vendi i fundit, vetëm një fitues

- **Hapat:** u ekzekutua `node --env-file=.env scripts/prova-gara.mjs`: udhëtim me 1 vend dhe dy kërkesa; dy thirrje pranimi u nisën me `Promise.all` pa pritur të parën.
- **Pritshmëria:** njëra kthen `pranuar`, tjetra `pa_vende`; vetëm 1 kërkesë është e pranuar, vendet 0 dhe vetëm një njoftim.
- **Vëzhgimi:** Rezultatet ishin `pa_vende,pranuar`; vendet mbetën 0; vetëm një kërkesë ishte e pranuar; vetëm fituesi mori njoftim; përsëritja e fituesit ktheu `tashme_pranuar` dhe vendet mbetën 0.

## Ku gjendet puna

- `aplikacioni/schema-java12.sql`: kufizimi i vendeve dhe funksioni i pranimit me kontrolle të plota dhe transaksion.
- `aplikacioni/src/lib/kerkesat.ts`: validimi `idNumerikEVlefshme` dhe thirrja e funksionit të databazës.
- `aplikacioni/src/app/api/kerkesat/[id]/prano/route.ts`: sesioni, kodet 400/401/403/404/409/503 dhe mesazhet.
- `aplikacioni/scripts/prova-gara.mjs`: prova e garës, e lejeve dhe e përsëritjes.
- `aplikacioni/schema-java11.sql`: njoftimi brenda të njëjtit transaksion të pranimit.

## Kufizime

- Nuk ka rrugë refuzimi, sepse projekti nuk e kishte nga java 10; refuzimi është opsional në detyrë.
- Nuk u provua një gabim i detyruar i databazës gjatë pranimit. Nëse ndodh, API kthen 503 dhe transaksioni nuk ruan statusin ose uljen e vendeve.
- Konkurrenca u provua me dy thirrje `Promise.all` kundër të njëjtës bazë Neon; nuk u provua me dy instanca serveri ose me vonesë rrjeti.

## Verifikimi

- `npx tsc --noEmit`, `npm run lint` dhe `npm run build` kaluan në `aplikacioni/`.
- Migrimi u ekzekutua në Neon me `node --env-file=.env scripts/zbato-sql.mjs schema-java12.sql`.
- `node --env-file=.env scripts/prova-gara.mjs` kaluan të gjitha provat e serverit/databazës, përfshirë garën me `Promise.all`.
- Serveri i prodhimit lokal u provua me `curl`: ID e pavlefshme → 400, pa sesion → 401, edhe me fusha klienti `role`/`ownerId`/`vende` → 401.
- Pranimi u provua edhe pa tabelën e javës 11: `njoftimet` u riemërtua përkohësisht, pranimi ktheu `pranuar`, vendet shkuan 1 → 0 dhe tabela u rikthye menjëherë. Kjo konfirmon që Java 12 nuk varet nga njoftimet.
- Provat manuale me dy dritare dhe pranim real nga një sesion OAuth mbeten për t’u bërë në shfletues.

## Ndihma nga AI

U përdor AI për të analizuar kërkesat e javës 12, për të forcuar validimin dhe për të shkruar provat. Migrimi dhe prova e garës u ekzekutuan në Neon; provat manuale me dy llogari në shfletues nuk u ekzekutuan.
