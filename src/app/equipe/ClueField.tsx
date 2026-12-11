"use client";

import { useId, useRef, useState, useTransition } from "react";
import { generateClue } from "./actions";

type Props = { rank: number; title: string; defaultValue: string; canGenerate: boolean; className: string };

/** Un indice, avec une proposition écrite à partir de la description. Rien n'est publié sans « Enregistrer ». */
export function ClueField({ rank, title, defaultValue, canGenerate, className }: Props) {
  const id = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();

  function generate() {
    const form = area.current?.form;
    if (!form) return;
    // Valeurs à l'écran, même pas encore enregistrées.
    const data = new FormData(form);
    data.set("rank", String(rank));
    setError("");
    startTransition(async () => {
      try {
        const result = await generateClue(data);
        if (result.ok && area.current) area.current.value = result.text;
        else setError(result.text);
      } catch {
        setError("Connexion impossible, réessaie.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-bold">
          {title}
        </label>
        {canGenerate && (
          <button type="button" onClick={generate} disabled={busy} aria-label={`Générer l’indice ${rank + 1}`} className="min-h-11 shrink-0 rounded-xl border border-line px-3 text-[13px] font-bold disabled:opacity-50">
            {busy ? "Un instant…" : "Générer"}
          </button>
        )}
      </div>
      <textarea ref={area} id={id} name={`clue${rank + 1}`} defaultValue={defaultValue} rows={2} maxLength={160} className={className} />
      {error && (
        <p role="alert" className="text-[13px] font-bold">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}
