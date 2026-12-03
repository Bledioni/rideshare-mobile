"use client";

import { useState, useSyncExternalStore } from "react";

/** Leja e shfletuesit për njoftime kur skeda është në sfond. */
export function AktivizoNjoftimet() {
  // Në server nuk ka leje (null); në shfletues lexohet direkt.
  const fillestare = useSyncExternalStore(
    () => () => {},
    () => ("Notification" in window ? Notification.permission : "pa_mbeshtetje"),
    () => null,
  );
  const [eRe, setLeja] = useState<NotificationPermission | null>(null);
  const leja = eRe ?? fillestare;

  if (leja === null || leja === "pa_mbeshtetje") return null;
  if (leja === "granted") {
    return <p className="muted small">🔔 Njoftimet e shfletuesit janë aktive.</p>;
  }
  if (leja === "denied") {
    return <p className="muted small">Njoftimet e shfletuesit janë bllokuar. Do t’i shohësh brenda faqes.</p>;
  }
  return (
    <button
      type="button"
      className="button button--ghost button--sm"
      onClick={async () => setLeja(await Notification.requestPermission())}
    >
      🔔 Aktivizo njoftimet e shfletuesit
    </button>
  );
}
