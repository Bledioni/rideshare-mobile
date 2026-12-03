"use client";

import Link from "next/link";
import { useNjoftimet, type Njoftim } from "@/lib/njoftimet-client";

function titulli(n: Njoftim) {
  return n.lloji === "kerkese_refuzuar"
    ? `${n.shoferi} e refuzoi kërkesën`
    : `${n.shoferi} e pranoi kërkesën`;
}

export function ListaNjoftimeve() {
  const { lista, palexuar, iKycur, offline, lexuarMe, lexoTani } = useNjoftimet();

  if (iKycur === null) {
    return <p className="muted">Po lexohen njoftimet nga serveri…</p>;
  }
  if (iKycur === false) {
    return <p className="muted">Hyr me GitHub për të parë njoftimet personale.</p>;
  }

  return (
    <section className="sync-card">
      <div className="sync-card__head">
        <h2>Njoftimet e mia</h2>
        <span className={palexuar > 0 ? "badge badge--warning" : "badge badge--muted"}>
          {palexuar} të palexuar
        </span>
      </div>

      {offline && (
        <p className="sync-warning" role="status">
          Pa lidhje · po riprovojmë. Lista e fundit mbetet e dukshme.
        </p>
      )}

      {lista.length === 0 ? (
        <p className="muted">
          Ende pa njoftime. Kur shoferi pronar përgjigjet, njoftimi ruhet këtu edhe pas Refresh-it.
        </p>
      ) : (
        <ul className="njoftimet__lista njoftimet__lista--faqe">
          {lista.map((n) => (
            <li key={n.id} className={n.lexuarMe ? "njoftimet__item" : "njoftimet__item njoftimet__item--re"}>
              <Link href={`/kerkesa/${n.kerkesId}?njoftim=${n.id}`}>
                <span className="njoftimet__titull">
                  {titulli(n)}{" "}
                  <span className={n.lexuarMe ? "badge badge--muted" : "badge badge--warning"}>
                    {n.lexuarMe ? "I lexuar" : "I palexuar"}
                  </span>
                </span>
                <span className="njoftimet__meta">
                  Kërkesa K-{n.kerkesId} · udhëtimi {n.udhetimId} · {n.nisja} → {n.destinacioni} · {n.ora}
                </span>
                <span className="njoftimet__koha">
                  {new Date(n.krijuarMe).toLocaleString("sq-AL", {
                    day: "2-digit", month: "2-digit", year: "numeric",
                    hour: "2-digit", minute: "2-digit",
                  })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <p className="sync-footer">
        {lexuarMe
          ? <>Përditësuar {new Date(lexuarMe).toLocaleTimeString("sq-AL")} · përditësim automatik çdo 5 sekonda</>
          : "Përditësim automatik çdo 5 sekonda"}
        <button className="button button--ghost button--sm" type="button" onClick={() => lexoTani.current()}>
          Rifresko tani
        </button>
      </p>
    </section>
  );
}
