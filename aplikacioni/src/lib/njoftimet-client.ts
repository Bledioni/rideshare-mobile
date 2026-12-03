"use client";

import { useEffect, useRef, useState } from "react";

export type LlojiNjoftimit = "kerkese_pranuar" | "kerkese_refuzuar";

export type Njoftim = {
  id: string;
  kerkesId: string;
  udhetimId: string;
  lloji: LlojiNjoftimit;
  statusi: "ne_pritje" | "pranuar";
  nisja: string;
  destinacioni: string;
  ora: string;
  shoferi: string;
  udhetari: string;
  krijuarMe: string;
  lexuarMe: string | null;
};

type Pergjigjja = {
  perdoruesi: string;
  palexuar: number;
  njoftimet: Njoftim[];
  lexuarMe: string;
};

const INTERVALI_MS = 5000;

/**
 * Leximi periodik i njoftimeve personale.
 * - 401 do të thotë mysafir: nuk shfaqet asgjë dhe leximi vazhdon me ritëm.
 * - Leximi i parë pas hapjes ose Refresh-it është historik: nuk shënohet si alarm i ri.
 * - Vetëm ID-të që mbërrijnë pas leximit të parë kalohen te onTeReja, një herë.
 * - Pas gabimit mbahet lista e fundit dhe provohet sërish; rikthimi i rrjetit lexon menjëherë.
 */
export function useNjoftimet(onTeReja?: (teReja: Njoftim[]) => void) {
  const [lista, setLista] = useState<Njoftim[]>([]);
  const [palexuar, setPalexuar] = useState(0);
  const [iKycur, setIKycur] = useState<boolean | null>(null);
  const [offline, setOffline] = useState(false);
  const [lexuarMe, setLexuarMe] = useState<string | null>(null);

  const njohura = useRef<Set<string> | null>(null);
  const perdoruesi = useRef<string | null>(null);
  const onTeRejaRef = useRef(onTeReja);
  const lexoTani = useRef<() => void>(() => {});

  useEffect(() => {
    onTeRejaRef.current = onTeReja;
  }, [onTeReja]);

  useEffect(() => {
    let aktiv = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let kontrolli: AbortController | null = null;
    let numeruesi = 0;

    async function lexo() {
      if (timer) clearTimeout(timer);
      kontrolli?.abort();
      const nr = ++numeruesi;
      const ac = new AbortController();
      kontrolli = ac;
      try {
        const res = await fetch("/api/njoftimet", { cache: "no-store", signal: ac.signal });
        if (res.status === 401) {
          if (aktiv && nr === numeruesi) {
            njohura.current = null;
            perdoruesi.current = null;
            setIKycur(false);
            setOffline(false);
            setLista([]);
            setPalexuar(0);
          }
          if (aktiv && nr === numeruesi) timer = setTimeout(lexo, INTERVALI_MS);
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as Pergjigjja;
        if (!aktiv || nr !== numeruesi) return;

        setIKycur(true);
        setOffline(false);
        setLista(data.njoftimet);
        setPalexuar(data.palexuar);
        setLexuarMe(data.lexuarMe);

        const idTani = new Set(data.njoftimet.map((n) => n.id));
        if (perdoruesi.current !== data.perdoruesi) {
          // Përdorues i ri ose leximi i parë: historia nuk është alarm.
          perdoruesi.current = data.perdoruesi;
          njohura.current = idTani;
        } else if (njohura.current === null) {
          njohura.current = idTani;
        } else {
          const teReja = data.njoftimet.filter((n) => !njohura.current!.has(n.id));
          njohura.current = idTani;
          if (teReja.length > 0) onTeRejaRef.current?.(teReja);
        }
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        if (aktiv && nr === numeruesi) setOffline(true);
      }
      if (aktiv && nr === numeruesi) timer = setTimeout(lexo, INTERVALI_MS);
    }

    lexoTani.current = () => void lexo();
    lexo();

    const neRikthim = () => { if (!document.hidden) void lexo(); };
    window.addEventListener("online", neRikthim);
    // Pas shënimit si i lexuar, numri përditësohet vetëm pas përgjigjes së serverit.
    window.addEventListener("rideshare:njoftimet", neRikthim);
    document.addEventListener("visibilitychange", neRikthim);

    return () => {
      aktiv = false;
      window.removeEventListener("online", neRikthim);
      window.removeEventListener("rideshare:njoftimet", neRikthim);
      document.removeEventListener("visibilitychange", neRikthim);
      if (timer) clearTimeout(timer);
      kontrolli?.abort();
      lexoTani.current = () => {};
    };
  }, []);

  return { lista, palexuar, iKycur, offline, lexuarMe, lexoTani };
}
