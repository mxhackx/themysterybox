"use client"; // une limite d'erreur est toujours un composant client

import Link from "next/link";
import { useEffect } from "react";

/** Panne inattendue : un message clair, sans détail technique. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-5 text-center">
      <h1 className="font-display text-4xl">Ça n’a pas marché</h1>
      <p className="max-w-sm text-ash">Si tu venais de payer, regarde « Mon compte » avant de recommencer.</p>
      <button type="button" onClick={() => retry()} className="btn min-h-13 bg-flame px-8 text-night">
        Réessayer
      </button>
      <Link href="/" className="font-bold underline underline-offset-4">
        Revenir à l’accueil
      </Link>
    </main>
  );
}
