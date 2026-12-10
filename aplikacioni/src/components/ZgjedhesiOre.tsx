"use client";

import { useEffect, useRef, useState } from "react";

const ORET = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTAT = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));
const SHPEJTA = ["07:30", "08:00", "08:15", "09:00", "13:00", "17:00"];

function ndajOren(vlera: string) {
  const perputhja = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(vlera);
  return perputhja
    ? { ore: perputhja[1], minuta: perputhja[2] }
    : { ore: "08", minuta: "15" };
}

function periudha(ore: string) {
  const numri = Number(ore);
  if (numri < 12) return "Paradite";
  if (numri < 17) return "Pasdite";
  return "Në mbrëmje";
}

type Props = {
  name?: string;
  defaultValue?: string;
  required?: boolean;
};

/**
 * Zgjedhës ore me pamje të personalizuar. Vlera ruhet në një input të fshehur,
 * kështu që server action merr të njëjtin `ora` si më parë.
 */
export function ZgjedhesiOre({ name = "ora", defaultValue = "08:15", required = false }: Props) {
  const [vlera, setVlera] = useState(() => ndajOren(defaultValue));
  const [hapur, setHapur] = useState(false);
  const [lart, setLart] = useState(false);
  const kuti = useRef<HTMLDivElement>(null);
  const butoni = useRef<HTMLButtonElement>(null);
  const ora = `${vlera.ore}:${vlera.minuta}`;

  function ndryshoHapjen() {
    if (hapur) {
      setHapur(false);
      return;
    }
    const kufiri = butoni.current?.getBoundingClientRect();
    if (kufiri) {
      const poshte = window.innerHeight - kufiri.bottom;
      setLart(poshte < 490 && kufiri.top > poshte);
    }
    setHapur(true);
  }

  useEffect(() => {
    if (!hapur) return;
    const mbyllNgaJashte = (event: PointerEvent) => {
      if (!kuti.current?.contains(event.target as Node)) setHapur(false);
    };
    const mbyllMeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHapur(false);
    };
    document.addEventListener("pointerdown", mbyllNgaJashte);
    document.addEventListener("keydown", mbyllMeEscape);
    return () => {
      document.removeEventListener("pointerdown", mbyllNgaJashte);
      document.removeEventListener("keydown", mbyllMeEscape);
    };
  }, [hapur]);

  return (
    <div className="ore-zgjedhesi" ref={kuti}>
      <span className="ore-zgjedhesi__etiketë">Ora e nisjes</span>
      <input type="hidden" name={name} value={ora} required={required} />

      <button
        type="button"
        ref={butoni}
        className="ore-zgjedhesi__trigger"
        aria-expanded={hapur}
        aria-haspopup="dialog"
        aria-label={`Ora e nisjes, ${ora}, ${periudha(vlera.ore).toLowerCase()}`}
        onClick={ndryshoHapjen}
      >
        <span className="ore-zgjedhesi__ikona" aria-hidden>
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 7.5V12l3 2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="ore-zgjedhesi__teksti">
          <strong>{ora}</strong>
          <small>{periudha(vlera.ore)} · zgjidh orën</small>
        </span>
        <span className={`ore-zgjedhesi__shigjeta${hapur ? " ore-zgjedhesi__shigjeta--hap" : ""}`} aria-hidden>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m7 10 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {hapur && (
        <div className={`ore-zgjedhesi__panel${lart ? " ore-zgjedhesi__panel--lart" : ""}`} role="dialog" aria-label={`Zgjidh orën e nisjes, aktualisht ${ora}`}>
          <div className="ore-zgjedhesi__head">
            <div>
              <span className="ore-zgjedhesi__eyebrow">Ora e nisjes</span>
              <strong className="ore-zgjedhesi__preview">{ora}</strong>
            </div>
            <button
              type="button"
              className="ore-zgjedhesi__mbyll"
              aria-label="Mbyll zgjedhësin e orës"
              onClick={() => setHapur(false)}
            >
              ×
            </button>
          </div>

          <div className="ore-zgjedhesi__shpejta">
            <span>Shpejt</span>
            <div className="ore-zgjedhesi__shpejta-lista">
              {SHPEJTA.map((opsion) => (
                <button
                  key={opsion}
                  type="button"
                  className="ore-zgjedhesi__chip"
                  aria-pressed={ora === opsion}
                  onClick={() => setVlera(ndajOren(opsion))}
                >
                  {opsion}
                </button>
              ))}
            </div>
          </div>

          <div className="ore-zgjedhesi__kolonat">
            <fieldset className="ore-zgjedhesi__grupi">
              <legend>Orë</legend>
              <div className="ore-zgjedhesi__rrjeti ore-zgjedhesi__rrjeti--ore">
                {ORET.map((o) => (
                  <button
                    key={o}
                    type="button"
                    className="ore-zgjedhesi__opsion"
                    aria-pressed={vlera.ore === o}
                    aria-label={`Ora ${o}`}
                    onClick={() => setVlera((v) => ({ ...v, ore: o }))}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="ore-zgjedhesi__grupi">
              <legend>Minuta</legend>
              <div className="ore-zgjedhesi__rrjeti ore-zgjedhesi__rrjeti--minuta">
                {MINUTAT.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className="ore-zgjedhesi__opsion"
                    aria-pressed={vlera.minuta === m}
                    aria-label={`${m} minuta`}
                    onClick={() => setVlera((v) => ({ ...v, minuta: m }))}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          <button type="button" className="ore-zgjedhesi__konfirmo" onClick={() => setHapur(false)}>
            Konfirmo orën {ora}
          </button>
        </div>
      )}
    </div>
  );
}
