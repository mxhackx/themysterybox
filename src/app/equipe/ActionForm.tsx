"use client";

import { useState, useTransition } from "react";
import type { FormMessage } from "./actions";

type Props = {
  action: (form: FormData) => Promise<FormMessage>;
  className: string;
  children: React.ReactNode;
  /** Boutons d'un long formulaire : ils restent en bas de l'écran, avec le message. */
  bar?: React.ReactNode;
};

/** Envoie sans vider les champs : une erreur ne fait rien perdre. */
export function ActionForm({ action, className, children, bar }: Props) {
  const [message, setMessage] = useState<FormMessage | null>(null);
  const [busy, startTransition] = useTransition();

  const status = (
    <p role="status" className={`text-sm font-bold empty:sr-only ${bar ? "min-w-0 px-2" : "w-full"} ${message?.ok ? "text-amber" : ""}`}>
      {message && `${message.ok ? "✓" : "⚠"} ${message.text}`}
    </p>
  );

  return (
    <form
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(async () => {
          try {
            setMessage(await action(form));
          } catch {
            setMessage({ ok: false, text: "Connexion impossible, réessaie." });
          }
        });
      }}
    >
      <fieldset disabled={busy} className="contents">
        {children}
      </fieldset>
      {bar ? (
        <div className="sticky bottom-3 z-10 col-span-full flex max-w-full flex-wrap items-center justify-end gap-3 justify-self-end rounded-2xl border border-hairline bg-night p-2 shadow-lg">
          {status}
          <fieldset disabled={busy} className="contents">
            {bar}
          </fieldset>
        </div>
      ) : (
        status
      )}
    </form>
  );
}
