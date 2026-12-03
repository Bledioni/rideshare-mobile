import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import Hyrja from "@/components/Hyrja";
import { ListaNjoftimeve } from "@/components/ListaNjoftimeve";

export const dynamic = "force-dynamic";

export default async function Njoftimet() {
  const session = await getServerSession(authOptions);
  const githubId = session?.user?.id;
  const brenda = Boolean(githubId && /^\d+$/.test(githubId));

  return (
    <main>
      <Link className="back-link" href="/panel">← Kthehu te paneli</Link>
      <header className="page-head">
        <p className="eyebrow">Njoftimet</p>
        <h1>Përgjigjet e shoferëve</h1>
        <p className="muted">
          Njoftimet ruhen në server, janë personale dhe mbeten në histori edhe pas leximit.
        </p>
      </header>

      {brenda ? (
        <ListaNjoftimeve />
      ) : (
        <section className="sync-card">
          <h2>Hyr në llogari</h2>
          <p className="muted">Njoftimet janë personale dhe lidhen me sesionin tënd.</p>
          <Hyrja brenda={false} />
        </section>
      )}
    </main>
  );
}
