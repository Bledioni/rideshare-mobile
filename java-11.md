# RideShare — Java 11 · Përgjigjja bëhet njoftim

## Çfarë u ndërtua

Përgjigjja e shoferit tani krijon një njoftim personal të ruajtur për udhëtarin. Njoftimi ka ID, ID-në e kërkesës, marrësin, llojin, `created_at` dhe `read_at` bosh deri në hapje (të njëjtët emra kolonash si në detyrë). I njëjti pranim i së njëjtës kërkesë nuk krijon njoftim të dytë.

- **Ruajtja:** tabela e re `njoftimet` në `aplikacioni/schema-java11.sql`. `marresi_id` është udhëtari i kërkesës dhe vendoset nga funksioni i serverit, jo nga telefoni. `UNIQUE (kerkes_id, marresi_id, lloji)` e ndalon kopjen.
- **Transaksioni:** funksioni `prano_kerkesen` bllokon rreshtin e udhëtimit (`FOR UPDATE`), ndryshon statusin dhe vendet, pastaj fut njoftimin në të njëjtin transaksion. Nëse një hap dështon, transaksioni kthehet mbrapsht dhe nuk mbetet njoftim pa pranim.
- **Leximi:** `GET /api/njoftimet` vetëm lexon. Serveri merr përdoruesin nga sesioni dhe filtron `marresi_id`, kështu që njoftimet e një udhëtari tjetër nuk kthehen. Përgjigjja përmban listën dhe `palexuar` (numrin e rreshtave pa `read_at`).
- **Lista dhe numri:** `Njoftimet.tsx` lexon çdo 5 sekonda, shfaq kambanën me numër në header, panelin me histori dhe toast vetëm për ID të re. Leximi i parë pas hapjes ose Refresh-it është historik dhe nuk shfaq alarme për njoftimet e vjetra. Toast-i zhduket, lista mbetet.
- **Hapja:** çdo njoftim lidhet me `/kerkesa/[id]?njoftim=...`. Serveri hap kërkesën vetëm nëse përdoruesi është udhëtari i saj ose shoferi pronar i udhëtimit.
- **Leximi i njoftimit:** `POST /api/njoftimet/[id]/lexuar` e shënon vetëm njoftimin e marrësit të sesionit. ID-ja e njoftimit nuk mjafton si autorizim. Shënimi është idempotent dhe nuk ndryshon kërkesën ose vendet. Numri ulet pas përgjigjes së suksesshme; nëse ruajtja dështon, njoftimi mbetet i palexuar dhe shfaqet butoni “Provo përsëri”.
- **Rilidhja:** nëse njoftimi mbërrin kur klienti ishte offline, leximi i radhës pas rikthimit e sjell një herë. Leximet e tjera nuk krijojnë kopje ose toast të dytë.

## Provat

### Rasti 1: Përgjigjja bëhet njoftim

- **Hapat:** u ekzekutua `node --env-file=.env scripts/prova-njoftimeve.mjs` pas migrimit, me rreshta fiktivë: shofer, udhëtar, udhëtim me 2 vende dhe një kërkesë.
- **Pritshmëria:** udhëtari merr 1 njoftim të palexuar; njoftimi ka ID-në e kërkesës; pranimi i përsëritur nuk shton rekord.
- **Vëzhgimi:** Të gjitha provat kaluan në Neon: u krijua vetëm një njoftim, marrësi ishte udhëtari, shoferi nuk mori njoftim për veten, `read_at` ishte `null`, dhe pranimi i përsëritur ktheu `tashme_pranuar` pa njoftim të dytë. Lista e një udhëtari tjetër përmbante 0 nga njoftimet e këtij udhëtari.

### Rasti 2: Hapja dhe shënimi si i lexuar

- **Hapat:** u provua në nivel serveri/databaze: një përdorues tjetër provoi të shënojë njoftimin, pastaj marrësi e shënoi dy herë.
- **Pritshmëria:** përdoruesi tjetër nuk ndryshon asgjë; marrësi e shënon një herë; përsëritja nuk e ndryshon kohën dhe vendet e udhëtimit mbeten të njëjta.
- **Vëzhgimi:** `UPDATE` nga përdoruesi tjetër preku 0 rreshta; marrësi preku 1 rresht; përsëritja mbajti të njëjtën kohë; numri i palexuar shkoi në 0 dhe vendet mbetën 1. Hapja me dy dritare reale nuk u ekzekutua.

### Rasti 3: Rilidhja pa njoftime të dyfishta

- **Hapat:** udhëtari vendoset në DevTools → Network → Offline; shoferi pranon; kthehet rrjeti dhe priten dy lexime.
- **Pritshmëria:** pas rilidhjes shfaqet 1 njoftim dhe 1 toast; dy lexime të tjera mbajnë të njëjtin numër pa toast të ri.
- **Vëzhgimi:** Nuk u ekzekutua në shfletues në këtë mjedis. Klienti mban grup ID-sh të njohura: leximi i parë është bazë, vetëm ID-të e reja njoftohen.

## Ku gjendet puna

- `aplikacioni/schema-java11.sql`: tabela `njoftimet` dhe funksioni i pranimit që e krijon njoftimin në të njëjtin transaksion.
- `aplikacioni/src/lib/njoftimet.ts`: leximi personal, hapja e kërkesës dhe shënimi si i lexuar.
- `aplikacioni/src/app/api/njoftimet/route.ts` dhe `.../[id]/lexuar/route.ts`: API-ja me sesion dhe kodet 401/400/404/503.
- `aplikacioni/src/lib/njoftimet-client.ts`: leximi periodik, dallimi mes historisë dhe njoftimit të ri.
- `aplikacioni/src/components/Njoftimet.tsx`, `ListaNjoftimeve.tsx`, `ShenoNjoftiminLexuar.tsx`: kambana, numri, lista, toast-i dhe shënimi si i lexuar.
- `aplikacioni/src/app/njoftimet/page.tsx` dhe `.../kerkesa/[id]/page.tsx`: historiku dhe detajet e kërkesës.
- `aplikacioni/scripts/prova-njoftimeve.mjs`: prova e serverit për një njoftim, përsëritjen, marrësin e gabuar dhe leximin idempotent.

## Kufizime

- Refuzimi nuk u shtua, sepse projekti nuk e kishte nga java 10; skema e lejon `kerkese_refuzuar`, por rruga e refuzimit mbetet për më vonë.
- Pranimet e bëra para migrimit nuk marrin njoftim automatike. Skema përmban një `INSERT` opsional për ato rreshta, i lënë në komente që të mos krijohen njoftime historike pa vendim.
- Web Push dhe shërbimi VAPID nuk u konfiguruan. Njoftimi i sistemit përdoret vetëm nëse shfletuesi e lejon; baza punon me listën brenda aplikacionit.
- Vonesa e listës është deri në 5 sekonda, sepse përdoret lexim periodik, jo WebSocket.

## Verifikimi

- `npx tsc --noEmit`, `npm run lint` dhe `npm run build` kaluan në `aplikacioni/`.
- Migrimi u ekzekutua në Neon me `node --env-file=.env scripts/zbato-sql.mjs schema-java11.sql`.
- `node --env-file=.env scripts/prova-njoftimeve.mjs` kaluan të gjitha provat e serverit/databazës: një njoftim, marrës i saktë, filtër personal, lexim idempotent dhe vendet e pandryshuara.
- Serveri lokal i prodhimit u provua me `curl`: `GET /api/njoftimet` pa sesion → 401, `POST /api/njoftimet/123/lexuar` pa sesion → 401, ID e pavlefshme → 400, `GET /njoftimet` → 200.
- Provat manuale me dy dritare dhe ndërprerje rrjeti mbeten për t’u bërë në shfletues.

## Ndihma nga AI

U përdor AI për të lexuar kërkesat, për të projektuar tabelën dhe për të implementuar API-në, komponentët dhe provën. Migrimi dhe prova e serverit u ekzekutuan në Neon; provat manuale me dy llogari në shfletues nuk u ekzekutuan.
