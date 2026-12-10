"use client";

import { useState, useTransition } from "react";
import { Field } from "../commander/Field";
import { hint, primaryButton } from "../commander/ui";
import { confirmCode, sendCode } from "./actions";

const FAILURES = {
  invalid: "Cette adresse n’est pas complète.",
  wait: "Patiente une minute avant de redemander un code.",
  unavailable: "La connexion est indisponible pour le moment.",
};

/** Deux temps : l'e-mail, puis le code reçu. */
export function LoginForm() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [simulationCode, setSimulationCode] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    startTransition(async () => {
      try {
        if (sent) {
          // En cas de succès, la page se recharge avec le compte.
          if (!(await confirmCode(email, code))) setError("Code faux ou expiré.");
          return;
        }
        const result = await sendCode(email);
        if (!result.ok) return setError(FAILURES[result.error]);
        setSimulationCode(result.simulationCode);
        setSent(true);
      } catch {
        setError("Connexion impossible, réessaie.");
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <h1 className="font-display text-3xl">Retrouve ton compte</h1>
      <p className="leading-relaxed text-ash">
        {sent
          ? `Si un compte existe pour ${email.trim()}, un code à 6 chiffres vient d’y partir.`
          : "Pas de mot de passe : on t’envoie un code par e-mail."}
      </p>

      {sent ? (
        <Field key="code" id="code" label="Code reçu" error={error} inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
      ) : (
        <Field key="email" id="email" label="Ton e-mail" error={error} type="email" autoComplete="email" placeholder="toi@exemple.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      )}

      {sent && simulationCode && (
        <p className="rounded-2xl border border-dashed border-line p-4 text-sm text-ash">
          Mode simulation, aucun e-mail ne part. Ton code : <strong className="text-cream">{simulationCode}</strong>
        </p>
      )}

      <button type="submit" disabled={busy || (sent ? code.length !== 6 : !email.trim())} className={primaryButton}>
        {busy ? "Un instant…" : sent ? "Entrer" : "Recevoir mon code"}
      </button>
      {sent && (
        <button
          type="button"
          onClick={() => {
            setSent(false);
            setCode("");
            setError("");
          }}
          className="min-h-11 cursor-pointer text-sm font-bold underline"
        >
          Changer d’e-mail ou renvoyer un code
        </button>
      )}
      {!sent && <p className={hint}>Ton compte est créé tout seul à ta première commande.</p>}
    </form>
  );
}
