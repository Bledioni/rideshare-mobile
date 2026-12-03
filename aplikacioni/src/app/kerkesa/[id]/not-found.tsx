import Link from "next/link";

export default function KerkesaNukUGjet() {
  return (
    <main>
      <section className="empty-state">
        <h1>Kërkesa nuk u gjet</h1>
        <p>Kjo kërkesë nuk ekziston ose nuk i lejohet përdoruesit të sesionit.</p>
        <Link className="button" href="/njoftimet">Kthehu te njoftimet</Link>
      </section>
    </main>
  );
}
