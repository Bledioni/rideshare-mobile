"use client";

import { useCallback, useEffect, useState } from "react";

type Gjendja = "duke" | "lexuar" | "gabim";

/**
 * Shënon njoftimin si të lexuar vetëm pas përgjigjes së suksesshme të serverit.
 * Kur ruajtja dështon, njoftimi mbetet i palexuar dhe ofrohet një provë tjetër.
 */
export function ShenoNjoftiminLexuar({ njoftimId }: { njoftimId: string }) {
  const [gjendja, setGjendja] = useState<Gjendja>("duke");
  const [mesazhi, setMesazhi] = useState("Po shënohet njoftimi si i lexuar…");

  const dergo = useCallback(async () => {
    setGjendja("duke");
    setMesazhi("Po shënohet njoftimi si i lexuar…");
    try {
      const res = await fetch(`/api/njoftimet/${encodeURIComponent(njoftimId)}/lexuar`, {
        method: "POST",
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Leximi nuk u ruajt.");
      setGjendja("lexuar");
      setMesazhi(data.mesazhi ?? "Njoftimi u shënua si i lexuar.");
      // Numri në header përditësohet vetëm pas konfirmimit të serverit.
      window.dispatchEvent(new Event("rideshare:njoftimet"));
    } catch (e) {
      setGjendja("gabim");
      setMesazhi(`${(e as Error).message} Njoftimi mbeti i palexuar.`);
    }
  }, [njoftimId]);

  useEffect(() => {
    // Ky efekt sinkronizohet me serverin në hapjen e faqes: shenja ruhet atje,
    // prandaj rezultati vjen si përgjigje e jashtme dhe jo nga një render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void dergo();
  }, [dergo]);

  return (
    <div
      className={gjendja === "gabim" ? "njoftimi-lexuar njoftimi-lexuar--gabim" : "njoftimi-lexuar"}
      role="status"
    >
      <p>{mesazhi}</p>
      {gjendja === "gabim" && (
        <button className="button button--ghost button--sm" type="button" onClick={() => void dergo()}>
          Provo përsëri
        </button>
      )}
    </div>
  );
}
