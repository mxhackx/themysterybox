"use client";

import { useState, useTransition } from "react";
import type { FormMessage } from "./actions";

type Props = {
  action: (form: FormData) => Promise<FormMessage>;
  className: string;
  children: React.ReactNode;
};

/** Envoie sans vider les champs : une erreur ne fait rien perdre. */
export function ActionForm({ action, className, children }: Props) {
  const [message, setMessage] = useState<FormMessage | null>(null);
  const [busy, startTransition] = useTransition();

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
      <p role="status" className={`w-full text-sm font-bold empty:sr-only ${message?.ok ? "text-amber" : ""}`}>
        {message && `${message.ok ? "✓" : "⚠"} ${message.text}`}
      </p>
    </form>
  );
}
