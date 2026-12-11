"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { askBox } from "@/app/chat";

type Line = { role: "user" | "assistant"; content: string; failed?: boolean };

const MAX_QUESTION = 300;
const bubble = "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-snug whitespace-pre-wrap break-words";

export function ChatBubble() {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [lines, busy, open]);

  function close() {
    setOpen(false);
    toggle.current?.focus();
  }

  function send(event: React.FormEvent) {
    event.preventDefault();
    const content = question.trim();
    if (!content || busy) return;
    // Les échecs restent à l'écran mais ne sont pas renvoyés au modèle.
    const history: Line[] = [...lines, { role: "user", content }];
    setLines(history);
    setQuestion("");
    startTransition(async () => {
      const sent = history.filter((line) => !line.failed).map(({ role, content }) => ({ role, content }));
      const reply = await askBox(sent).catch(() => ({ ok: false, text: "Connexion impossible, réessaie." }));
      setLines([...history, { role: "assistant", content: reply.text, failed: !reply.ok }]);
    });
  }

  return (
    <div className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-3 md:right-6 md:bottom-6">
      {open && (
        <div
          id="chat"
          role="dialog"
          aria-label="Pose ta question"
          onKeyDown={(event) => event.key === "Escape" && close()}
          className="flex h-[min(28rem,calc(100dvh-7rem))] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-hairline bg-panel shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-hairline py-1 pr-1 pl-4">
            <p className="font-extrabold">Une question ?</p>
            <button type="button" onClick={close} aria-label="Fermer le chat" className="size-11 text-2xl leading-none">
              ×
            </button>
          </div>
          <div role="log" aria-live="polite" className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
            <p className={`${bubble} self-start bg-hairline`}>Salut. La box, la cuisine, le chef : demande-moi.</p>
            {lines.map((line, i) => (
              <p key={i} className={`${bubble} ${line.role === "user" ? "self-end bg-flame text-night" : "self-start bg-hairline"}`}>
                {line.content}
              </p>
            ))}
            {busy && <p className={`${bubble} self-start bg-hairline text-muted`}>…</p>}
            <div ref={end} />
          </div>
          <form onSubmit={send} className="flex gap-2 border-t border-hairline p-3 pb-1">
            <input
              ref={input}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={MAX_QUESTION}
              aria-label="Ta question"
              placeholder="Ta question"
              enterKeyHint="send"
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-night px-3 text-base"
            />
            <button type="submit" disabled={busy || !question.trim()} className="min-h-11 rounded-xl bg-flame px-4 font-extrabold text-night disabled:opacity-50">
              Envoyer
            </button>
          </form>
          <p className="px-4 pb-2 text-[11px] text-muted">Réponses écrites par une IA. N’écris pas d’infos personnelles.</p>
        </div>
      )}
      <button
        ref={toggle}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={open ? "chat" : undefined}
        aria-label={open ? "Fermer le chat" : "Poser une question"}
        className="flex size-14 items-center justify-center rounded-full bg-flame text-night shadow-xl"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 fill-none stroke-current stroke-2">
          <path d="M4 5h16v11H9l-5 4z" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
