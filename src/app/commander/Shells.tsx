"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { CloseContext, useClose } from "./close";

// Plein écran sur téléphone, fenêtre centrée sur ordinateur.
const panel =
  "order-form mx-auto flex h-dvh w-full max-w-[460px] flex-col overflow-hidden bg-night bg-radial-[at_50%_112%] from-flame/30 via-wine via-30% to-night to-75% text-cream md:h-[min(50rem,92dvh)] md:max-w-[34rem] md:rounded-3xl md:border md:border-cream/15";

/** Ouverture directe de /commander. */
export function PageShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <CloseContext value={() => router.push("/")}>
      <main className={`${panel} md:my-auto`}>{children}</main>
    </CloseContext>
  );
}

/** Fenêtre par-dessus l'accueil. `<dialog>` gère le focus et la touche Échap. */
export function ModalShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label="Commander"
      onCancel={(event) => {
        event.preventDefault();
        router.back();
      }}
      className="m-auto max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-night/80 backdrop:backdrop-blur-sm md:w-[34rem]"
    >
      <CloseContext value={() => router.back()}>
        <div className={panel}>{children}</div>
      </CloseContext>
    </dialog>
  );
}

export function CloseButton({ children, className }: { children: React.ReactNode; className: string }) {
  const close = useClose();
  return (
    <button type="button" onClick={close} className={`cursor-pointer ${className}`}>
      {children}
    </button>
  );
}
