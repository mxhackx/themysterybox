"use client";

import { useEffect, useState } from "react";

/** Temps réel avant la clôture. `now` vient du serveur pour que les deux rendus concordent. */
export function Countdown({ closesAt, now }: { closesAt: number; now: number }) {
  const [left, setLeft] = useState(closesAt - now);

  useEffect(() => {
    const tick = () => setLeft(closesAt - Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [closesAt]);

  if (left <= 0) return <p className="font-extrabold">Les commandes viennent de fermer.</p>;

  const seconds = Math.floor(left / 1000);
  const parts = [
    { label: "jours", value: Math.floor(seconds / 86_400) },
    { label: "heures", value: Math.floor(seconds / 3600) % 24 },
    { label: "min", value: Math.floor(seconds / 60) % 60 },
    { label: "sec", value: seconds % 60 },
  ];

  return (
    <div role="timer" aria-label="Temps restant pour commander" className="flex flex-col items-center gap-2">
      <p className="text-[13px] font-extrabold uppercase">Fermeture des commandes dans</p>
      <dl className="flex gap-2">
        {parts.map((part) => (
          <div key={part.label} className="flex w-14 flex-col-reverse sm:w-18 items-center rounded-2xl border border-cream/15 bg-night/60 py-2">
            <dt className="text-[11px] font-bold text-ash uppercase">{part.label}</dt>
            <dd className="text-2xl font-extrabold text-amber tabular-nums">{String(part.value).padStart(2, "0")}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
