import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { lexoKerkesen, lexoNjoftimin } from "@/lib/njoftimet";
import { ShenoNjoftiminLexuar } from "@/components/ShenoNjoftiminLexuar";
import Hyrja from "@/components/Hyrja";

export const dynamic = "force-dynamic";

export default async function DetajetKerkeses({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ njoftim?: string }>;
}) {
  const { id } = await params;
  const { njoftim } = await searchParams;

  const session = await getServerSession(authOptions);
  const githubId = session?.user?.id;
  if (!githubId || !/^\d+$/.test(githubId)) {
    return (
      <main>
        <Link className="back-link" href="/njoftimet">← Kthehu te njoftimet</Link>
        <section className="sync-card">
          <h1>Hyr në llogari</h1>
          <p className="muted">Kjo kërkesë është private. Hyr me llogarinë që e dërgoi ose me shoferin pronar.</p>
          <Hyrja brenda={false} />
        </section>
      </main>
    );
  }

  let kerkesa: Awaited<ReturnType<typeof lexoKerkesen>> = null;
  try {
    kerkesa = await lexoKerkesen(id, githubId);
  } catch {
    return (
      <main>
        <Link className="back-link" href="/njoftimet">← Kthehu te njoftimet</Link>
        <section className="empty-state">
          <h1>Diçka nuk shkoi mirë</h1>
          <p role="alert">Nuk u lidhëm me databazën. Provo përsëri.</p>
        </section>
      </main>
    );
  }
  if (!kerkesa) notFound();

  // Njoftimi pranohet vetëm nëse i përket këtij përdoruesi dhe kësaj kërkese.
  let njoftimIKesajKerkes: Awaited<ReturnType<typeof lexoNjoftimin>> = null;
  if (njoftim) {
    try {
      const n = await lexoNjoftimin(njoftim, githubId);
      if (n && n.kerkesId === kerkesa.id) njoftimIKesajKerkes = n;
    } catch {
      // Kërkesa hapet gjithsesi; leximi i njoftimit provohet përsëri nga serveri.
    }
  }

  const pranuar = kerkesa.statusi === "pranuar";

  return (
    <main>
      <Link className="back-link" href="/njoftimet">← Kthehu te njoftimet</Link>

      <header className="page-head">
        <p className="eyebrow">Detajet · K-{kerkesa.id}</p>
        <h1>
          {kerkesa.nisja} <span className="trip-card__arrow">→</span> {kerkesa.destinacioni}
        </h1>
        <p className="muted">Nisja në orën <strong>{kerkesa.ora}</strong> · udhëtimi #{kerkesa.udhetimId}</p>
      </header>

      <section className="sync-card">
        <div className="sync-card__head">
          <h2>Kërkesa e {kerkesa.udhetari}</h2>
          <span className={pranuar ? "badge badge--success" : "badge badge--warning"}>
            {pranuar ? "U pranua" : "Në pritje"}
          </span>
        </div>

        <dl className="sync-grid">
          <div>
            <dt>Statusi</dt>
            <dd>{pranuar ? "Vendi u konfirmua." : "Ende pa konfirmim nga shoferi."}</dd>
          </div>
          <div>
            <dt>Vende të lira</dt>
            <dd className="sync-seats">{kerkesa.vende}</dd>
          </div>
          <div>
            <dt>Shoferi</dt>
            <dd>{kerkesa.shoferi}</dd>
          </div>
          <div>
            <dt>Udhëtari</dt>
            <dd>{kerkesa.udhetari}</dd>
          </div>
          <div className="sync-grid__wide">
            <dt>Vendtakimi</dt>
            <dd>📍 {kerkesa.vendtakimi}</dd>
          </div>
        </dl>

        {njoftimIKesajKerkes && <ShenoNjoftiminLexuar njoftimId={njoftimIKesajKerkes.id} />}

        <p className="row">
          <Link className="button button--ghost" href={`/udhetimi/${kerkesa.udhetimId}`}>
            Hap udhëtimin
          </Link>
          <Link className="button button--ghost" href="/njoftimet">Te lista e njoftimeve</Link>
        </p>
      </section>
    </main>
  );
}
