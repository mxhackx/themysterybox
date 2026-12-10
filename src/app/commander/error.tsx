"use client";

import { primaryButton } from "./ui";

export default function OrderError({ unstable_retry }: { unstable_retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-5 px-6 text-center">
      <h1 className="font-display text-3xl">Oups.</h1>
      <p role="alert" className="text-ash">
        Impossible de charger les commandes. Réessaie dans un instant.
      </p>
      <button type="button" onClick={unstable_retry} className={primaryButton}>
        Réessayer
      </button>
    </main>
  );
}
