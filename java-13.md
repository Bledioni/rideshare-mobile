# RideShare · Java 13

## Pika e nisjes

- Faqja dhe skenari fiktiv: `/udhetimi/1` — detajet e udhëtimit “Prishtinë → …”, i hapur si mysafir me të dhëna fiktive. Nuk u hap asnjë llogari dhe nuk u dërgua asnjë kërkesë reale.
- Pajisja ose emulimi, gjerësia, shfletuesi dhe versioni: Chrome 160.0.8195.19 (headless) me Lighthouse 12.8.2, profili **Mobile**, ekran 412 × 823.
- Mënyra e nisjes, profili i rrjetit dhe gjendja e cache-it: `npm run build` + `npm run start` në `aplikacioni/` (prodhim lokal, port 3100), rrjet i simuluar 150 ms RTT / 1638 kbps, cache i ftohtë dhe i njëjti profil për të gjitha matjet.
- Problemi që pashë dhe çfarë parashikova: karta “Gjendja e udhëtimit” fillimisht shfaqej si një rresht i vogël (“Po lexohet gjendja nga serveri…”) dhe më pas zgjerohej pas përgjigjes së klientit, duke e shtyrë përmbajtjen poshtë. Në Lighthouse kjo doli si **Cumulative Layout Shift 0.059** dhe elementi që lëvizi ishte `body > footer.site-footer`. Parashikova që nëse HTML-ja e parë e faqes e përmban kartën e plotë, nuk do të ketë zhvendosje dhe CLS do të bjerë në 0.

## Matjet

Përdor të njëjtën metrikë me të njëjtën njësi dhe kushtet e mësipërme.

| Versioni | Commit | Metrika / njësia | Matja 1 | Matja 2 | Matja 3 | Mediana |
| --- | --- | --- | --- | --- | --- | --- |
| Para | `af1dee5` | CLS (pa njësi) | 0 | 0.059 | 0.059 | **0.059** |
| Pas | `25479db` | CLS (pa njësi) | 0 | 0 | 0 | **0** |

Matjet e plota, komanda e Lighthouse dhe auditimi `layout-shifts` janë në `prova/java-13-matjet.txt`, me raportet JSON `prova/java-13-lighthouse-para.json` dhe `prova/java-13-lighthouse-pas.json`. Pamja e faqes pas ndryshimit: `prova/java-13-faqja.png`.

## Ndryshimi

- Çfarë ndryshova dhe në cilin skedar:
  - `aplikacioni/src/app/udhetimi/[id]/page.tsx` lexon gjendjen edhe në server me `lexoGjendjen(id, sesioniId)` dhe ia kalon komponentit si `fillestare`; roli i shoferit nxirret nga e njëjta gjendje, pa një `SELECT 1` të veçantë.
  - `aplikacioni/src/components/GjendjaUdhetimit.tsx` e nis `useState` me këtë gjendje, prandaj karta e plotë del që në HTML-in e parë; leximi periodik çdo 5 sekonda mbetet i njëjti.
  - Nuk u ndryshua asnjë rrugë API, skemë ose rregull i lejeve.
- Çfarë tregojnë matjet dhe çfarë mund të ketë ndikuar në to: mediana e CLS-së ra nga 0.059 në 0, sepse faqja e parë tani përmban kartën përfundimtare dhe nuk ka më kornizë të vogël që zgjerohet. Në variantin “para” vetëm 2 nga 3 matjet e kapën zhvendosjen (e para dha 0), prandaj u përdor mediana; edhe pas ndryshimit rezultatet u përsëritën tri herë. LCP-ja luhatet 2.2–2.6 s në të dy variantet dhe nuk ishte metrika e zgjedhur. Pikët e performancës shkuan 89–98 → 97–99, por kjo nuk është provë e vetme sepse luhatja mes raporteve është e madhe.
- Lidhja e provës ose e pamjes pa të dhëna personale: `prova/java-13-matjet.txt`, `prova/java-13-lighthouse-para.json`, `prova/java-13-lighthouse-pas.json`, `prova/java-13-faqja.png`.

## Rasti 1 · Lista mbërrin më shpejt

- Filtri që provova dhe detajet që u hapën: projekti nuk ka filtër qyteti si në shembullin e mësimit, prandaj prova ekuivalente është lista → detajet. Hapa listën në `/`, zgjodha udhëtimin e parë dhe lidhja `/udhetimi/1` hapi të njëjtin udhëtim (titulli dhe ora përputhen me kartën). Nuk u prek asnjë filtër, sepse ai nuk ekziston në këtë version.

## Rasti 2 · Pamja mbetet e qëndrueshme

- Pamja në telefon dhe çfarë ndodhi me butonin gjatë ngarkimit: në 412 px karta “Gjendja e udhëtimit” del e plotë që në ngarkimin e parë dhe butoni “Kërko një vend” / mesazhi i mysafirit nuk lëvizin kur vjen përgjigjja e leximit periodik. Auditimi `layout-shifts` pas ndryshimit nuk regjistron asnjë element të zhvendosur; para ndryshimit regjistronte footer-in, i cili shtyhej poshtë bashkë me gjithçka mbi të.

## Rasti 3 · Optimizimi ruan saktësinë

- Kërkesa fiktive dhe numri i vendeve para/pas pranimit: u ekzekutua `node --env-file=.env scripts/prova-gara.mjs` pas ndryshimit. Udhëtim me 1 vend dhe dy kërkesa: para pranimit 1 vend, pas pranimit 0; vetëm një kërkesë kaloi si `pranuar`, tjetra mori `pa_vende`.
- Çfarë ndodhi kur riprovova veprimin dhe kur hapa një llogari tjetër: përsëritja e pranimit nga i njëjti shofer ktheu `tashme_pranuar` dhe vendet mbetën 0; udhëtari dhe një shofer tjetër morën `ndaluar`; vetëm fituesi mori njoftim. Nuk u krijua njoftim i dytë.
- Çfarë dështoi ose mbeti pa provuar: prova me dy llogari reale në shfletues (hyrje me GitHub në dy dritare) nuk u ekzekutua; lejet, statusi dhe privatësia u provuan në nivel serveri/databaze, si në javën 12. Faqja nuk ka filtër qyteti dhe as figurë itinerari, prandaj problemi i zgjedhur është karta e gjendjes që lëvizte përmbajtjen, jo figura e shembullit.

## Dorëzimi

- Lidhja e Issue-t, pasi ta hapësh: _(plotëso pas dorëzimit)_
- Çfarë korrigjova, nëse kërkoi korrigjim kontrolli: _(plotëso pas përgjigjes së GitHub-it)_

## Verifikimi

- `npx tsc --noEmit`, `npm run lint` dhe `npm run build` kaluan në `aplikacioni/`.
- `npm run start` u nis në portin 3100 dhe `/udhetimi/1` ktheu 200 me kartën e plotë në HTML (pa “Po lexohet gjendja…”).
- Tri matje Lighthouse para dhe tri pas, me të njëjtin profil Mobile; CLS 0.059 → 0.
- `node --env-file=.env scripts/prova-gara.mjs` kreu të gjitha provat e pranimit, lejeve, garës dhe përsëritjes.

## Ndihma nga AI

U përdor AI për të lexuar kërkesat, për të gjetur burimin e zhvendosjes në kodin e javës 12, për të kaluar gjendjen nga serveri në komponent dhe për të ekzekutuar matjet dhe provat. Lighthouse u ekzekutua realisht në Chrome headless kundër ndërtimit lokal; provat me dy llogari në shfletues mbeten për t’u bërë.
