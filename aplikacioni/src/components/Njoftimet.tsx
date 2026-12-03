"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNjoftimet, type Njoftim } from "@/lib/njoftimet-client";

const ZHDUKET_PAS_MS = 12000;

function titulli(n: Njoftim) {
  return n.lloji === "kerkese_refuzuar"
    ? `${n.shoferi} e refuzoi kërkesën`
    : `${n.shoferi} e pranoi kërkesën`;
}

function pershkrimi(n: Njoftim) {
  return `${n.nisja} → ${n.destinacioni} · ${n.ora} · Kërkesa K-${n.kerkesId}`;
}

/**
 * Java 11 · qendra e njoftimeve.
 * Lista dhe numri vijnë nga /api/njoftimet (të ruajtura në databazë).
 * Toast-i shfaqet vetëm për ID të re pas leximit të parë dhe vetëm një herë.
 * Historia mbetet në panel edhe pasi toast-i zhduket.
 */
export function Njoftimet() {
  const [toasts, setToasts] = useState<Njoftim[]>([]);
  const [hapur, setHapur] = useState(false);
  const shfaqur = useRef(new Set<string>());
  const timerat = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const kuti = useRef<HTMLDivElement | null>(null);

  const mbyllToast = useCallback((id: string) => {
    setToasts((l) => l.filter((n) => n.id !== id));
    const t = timerat.current.get(id);
    if (t) clearTimeout(t);
    timerat.current.delete(id);
  }, []);

  const trajtoTeReja = useCallback((teReja: Njoftim[]) => {
    const shto = teReja.filter((n) => !shfaqur.current.has(n.id));
    if (shto.length === 0) return;
    shto.forEach((n) => {
      shfaqur.current.add(n.id);
      timerat.current.set(n.id, setTimeout(() => mbyllToast(n.id), ZHDUKET_PAS_MS));
      // Njoftimi i sistemit është opsional; lista brenda aplikacionit mbetet gjithmonë.
      try {
        if (document.hidden && "Notification" in window && Notification.permission === "granted") {
          new Notification(titulli(n), {
            body: pershkrimi(n),
            icon: "/icons/icon-192.png",
            tag: `njoftim-${n.id}`,
          });
        }
      } catch {
        // Disa shfletues nuk lejojnë Notification pa Service Worker; tosti mbetet.
      }
    });
    setToasts((l) => [...shto, ...l].slice(0, 4));
  }, [mbyllToast]);

  const { lista, palexuar, iKycur, offline, lexuarMe } = useNjoftimet(trajtoTeReja);

  useEffect(() => {
    const t = timerat.current;
    return () => {
      t.forEach(clearTimeout);
      t.clear();
    };
  }, []);

  useEffect(() => {
    if (!hapur) return;
    const jashte = (e: MouseEvent) => {
      if (kuti.current && !kuti.current.contains(e.target as Node)) setHapur(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setHapur(false); };
    document.addEventListener("mousedown", jashte);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", jashte);
      document.removeEventListener("keydown", esc);
    };
  }, [hapur]);

  if (iKycur !== true) return null;

  return (
    <div className="njoftimet" ref={kuti}>
      <button
        type="button"
        className="njoftimet__buton"
        aria-expanded={hapur}
        aria-controls="njoftimet-panel"
        aria-label={palexuar > 0 ? `Njoftimet, ${palexuar} të palexuar` : "Njoftimet"}
        onClick={() => setHapur((h) => !h)}
      >
        <span aria-hidden>🔔</span>
        <span className="njoftimet__etikete">Njoftimet</span>
        {palexuar > 0 && <span className="njoftimet__numri">{palexuar}</span>}
      </button>

      {hapur && (
        <div className="njoftimet__panel" id="njoftimet-panel" role="dialog" aria-label="Njoftimet">
          <div className="njoftimet__head">
            <strong>Njoftimet</strong>
            <span className={palexuar > 0 ? "badge badge--warning" : "badge badge--muted"}>
              {palexuar} të palexuar
            </span>
          </div>

          {offline && (
            <p className="njoftimet__offline" role="status">
              Pa lidhje · po riprovojmë. Numri mund të jetë i vjetër.
            </p>
          )}

          {lista.length === 0 ? (
            <p className="muted">Ende pa njoftime. Kur shoferi përgjigjet, e shfaqim këtu.</p>
          ) : (
            <ul className="njoftimet__lista">
              {lista.slice(0, 8).map((n) => (
                <li key={n.id} className={n.lexuarMe ? "njoftimet__item" : "njoftimet__item njoftimet__item--re"}>
                  <Link
                    href={`/kerkesa/${n.kerkesId}?njoftim=${n.id}`}
                    onClick={() => { setHapur(false); mbyllToast(n.id); }}
                  >
                    <span className="njoftimet__titull">{titulli(n)}</span>
                    <span className="njoftimet__meta">{pershkrimi(n)}</span>
                    <span className="njoftimet__koha">
                      {new Date(n.krijuarMe).toLocaleString("sq-AL", {
                        day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
                      })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="njoftimet__foot">
            <Link href="/njoftimet" onClick={() => setHapur(false)}>Shiko të gjitha njoftimet →</Link>
            {lexuarMe && (
              <span className="muted small">
                Përditësuar {new Date(lexuarMe).toLocaleTimeString("sq-AL")}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((n) => (
          <div
            key={n.id}
            className={`toast ${n.lloji === "kerkese_refuzuar" ? "toast--info" : "toast--success"}`}
            role="status"
          >
            <span className="toast__icon" aria-hidden>
              {n.lloji === "kerkese_refuzuar" ? "!" : "✓"}
            </span>
            <div className="toast__body">
              <strong>{titulli(n)}</strong>
              <p>{pershkrimi(n)}</p>
              <Link
                className="toast__link"
                href={`/kerkesa/${n.kerkesId}?njoftim=${n.id}`}
                onClick={() => mbyllToast(n.id)}
              >
                Hap kërkesën →
              </Link>
            </div>
            <button
              className="toast__close"
              type="button"
              aria-label="Mbyll njoftimin"
              onClick={() => mbyllToast(n.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
