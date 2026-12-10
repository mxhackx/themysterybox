"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { conflicts } from "@/lib/allergies";
import { formatPrice } from "@/lib/format";
import { fieldErrors, OPERATORS } from "@/lib/order-input";
import type { SlotAvailability } from "@/lib/orders";
import { placeOrder, type PlaceOrderResult } from "./actions";
import { AllergyStep } from "./AllergyStep";
import { useClose } from "./close";
import { DetailsStep } from "./DetailsStep";
import { emptyState, loadState, saveState, type FormData, type FormState } from "./form-state";
import { PaymentStatus } from "./PaymentStatus";
import { CloseButton } from "./Shells";
import { SlotStep } from "./SlotStep";
import { primaryButton } from "./ui";

type Props = {
  week: { id: number; day: string; price: number; allergens: string[]; slots: SlotAvailability[] } | null;
  closed: { title: string; text: string } | null;
  simulation: boolean;
};

type Failure = Extract<PlaceOrderResult, { ok: false }>["error"];

const FAILURES: Record<Failure, string> = {
  closed: "Les commandes viennent de fermer.",
  allergy: "La box contient un de tes allergènes.",
  sold_out: "La dernière box vient de partir.",
  slot_full: "Ce créneau vient de se remplir. Choisis une autre heure.",
  pending: "Un paiement est déjà en cours pour ce numéro. Réessaie dans 10 minutes.",
  too_many: "Trop de commandes en attente depuis cette connexion. Réessaie dans 10 minutes.",
  invalid: "Vérifie tes informations.",
  unavailable: "Les commandes sont indisponibles pour le moment.",
  payment: "La demande de paiement n’est pas partie. Réessaie.",
};

const TITLES = { 1: "Une allergie ?", 2: "Quelle heure ?", 3: "Infos et paiement" };

const SECTIONS = {
  phone: [[1], [2], [3]],
  desktop: [[1, 2], [3]],
} as const;

const subscribe = () => () => {};

const DESKTOP = "(min-width: 768px)";
function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Le formulaire lit sessionStorage : on ne l'affiche qu'une fois dans le navigateur. */
export function OrderForm(props: Props) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  return ready ? <Form {...props} /> : <p className="m-auto text-ash">Chargement…</p>;
}

function Form({ week, closed, simulation }: Props) {
  const [state, setState] = useState<FormState>(loadState);
  const [attempted, setAttempted] = useState(false);
  const [failure, setFailure] = useState("");
  const [sending, startSending] = useTransition();
  const { step, data, orderId } = state;
  const close = useClose();
  const desktop = useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );

  useEffect(() => saveState(state), [state]);

  const patch = (change: Partial<FormData>) => {
    setFailure("");
    setState((s) => ({ ...s, data: { ...s.data, ...change } }));
  };
  const goTo = (next: FormState["step"]) => setState((s) => ({ ...s, step: next }));

  if (orderId) {
    return (
      <PaymentStatus
        orderId={orderId}
        operator={OPERATORS.find((o) => o.id === data.operator)!.label}
        price={week?.price ?? null}
        simulation={simulation}
        onRetry={() => setState((s) => ({ ...s, orderId: null }))}
        onDone={() => {
          saveState(emptyState);
          close();
        }}
      />
    );
  }

  if (!week || closed) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
        <h1 className="font-display text-3xl">{closed?.title}</h1>
        <p className="leading-relaxed text-ash">{closed?.text}</p>
        <CloseButton className="min-h-11 font-bold underline underline-offset-4">
          Revenir à l’accueil
        </CloseButton>
      </main>
    );
  }

  const slot = week.slots.find((s) => s.id === data.slotId && s.remaining > 0);
  const allergyBlock = conflicts(data.allergies, data.otherAllergy, week.allergens).length > 0;
  const allergyMissing = !data.allergies.length
    ? "Dis-nous tes allergies"
    : data.allergies.includes("autre") && !data.otherAllergy.trim()
      ? "Précise ton allergie"
      : "";

  // On ne reste jamais sur une étape dont les précédentes ne sont plus valides.
  const current = allergyBlock || allergyMissing ? 1 : !slot && step === 3 ? 2 : step;

  // Sur ordinateur, allergies et horaire tiennent sur la même étape.
  const pages: readonly (readonly FormState["step"][])[] = desktop ? SECTIONS.desktop : SECTIONS.phone;
  const page = pages.findIndex((sections) => sections.includes(current));
  const sections = pages[page];

  const allergyReason = allergyBlock ? "Commande impossible" : allergyMissing;
  const blocked =
    (sections.includes(1) && allergyReason) ||
    (sections.includes(2) && !slot ? "Choisis une heure" : "");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (blocked || sending) return;
    if (current !== 3) return goTo(pages[page + 1][0]);

    const errors = fieldErrors(data);
    const firstWrong = Object.entries(errors).find(([, message]) => message)?.[0];
    if (firstWrong) {
      setAttempted(true);
      document.getElementById(firstWrong)?.focus();
      return;
    }

    setFailure("");
    startSending(async () => {
      try {
        const result = await placeOrder({ ...data, weekId: week!.id, slotId: slot!.id });
        if (result.ok) {
          setState((s) => ({ ...s, orderId: result.orderId }));
          return;
        }
        setFailure(FAILURES[result.error]);
        if (result.error === "slot_full") patchSlot();
      } catch {
        setFailure("Connexion impossible. Tes infos sont gardées, réessaie.");
      }
    });
  }

  const patchSlot = () => setState((s) => ({ ...s, step: 2, data: { ...s.data, slotId: null } }));

  const action = sending
    ? "Envoi…"
    : blocked || (current === 3 ? `Payer ${formatPrice(week.price)}` : "Continuer");

  return (
    <>
      <div className="flex items-center justify-between px-6 pt-2 text-sm font-extrabold">
        <CloseButton className="min-h-11">Fermer</CloseButton>
        <span>
          {page + 1} sur {pages.length}
        </span>
      </div>
      <nav aria-label="Étapes" className="flex gap-1.5 px-6">
        {pages.map((group, i) => (
          <button
            key={group[0]}
            type="button"
            disabled={i >= page}
            aria-current={i === page ? "step" : undefined}
            aria-label={`Étape ${i + 1} sur ${pages.length} : ${group.map((n) => TITLES[n]).join(" ")}`}
            onClick={() => goTo(group[0])}
            className="flex h-11 flex-1 items-center enabled:cursor-pointer"
          >
            <span className={`h-1 w-full rounded-full ${i <= page ? "bg-crimson" : "bg-cream/20"}`} />
          </button>
        ))}
      </nav>

      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        {/* `key` : chaque étape repart du haut. */}
        <div key={page} className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-x-hidden overflow-y-auto px-6 pt-6 pb-2">
          <div className="mb-1 flex items-center justify-between gap-3">
            <h1 className="font-display text-[28px] leading-tight">{TITLES[sections[0]]}</h1>
            {/* eslint-disable-next-line @next/next/no-img-element -- voir MysteryBox */}
            <img src="/3d/question.webp" alt="" width={900} height={900} className="-my-4 -mr-4 w-24 shrink-0 animate-float" />
          </div>
          {sections.includes(1) && (
            <AllergyStep
              selected={data.allergies}
              other={data.otherAllergy}
              boxAllergens={week.allergens}
              onChange={patch}
            />
          )}
          {sections.length > 1 && (
            <h2 className="mt-4 font-display text-[28px] leading-tight">{TITLES[2]}</h2>
          )}
          {sections.includes(2) && (
            <SlotStep day={week.day} slots={week.slots} selected={data.slotId} onSelect={(slotId) => patch({ slotId })} />
          )}
          {current === 3 && (
            <>
              <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <span className="text-sm text-ash">1 box mystère · lundi à {slot?.time}</span>
                <strong className="text-[22px] whitespace-nowrap">{formatPrice(week.price)}</strong>
              </div>
              <DetailsStep details={data} showAll={attempted} onChange={patch} />
            </>
          )}
        </div>
        <div className="px-6 pt-2.5 pb-5">
          {failure && (
            <p role="alert" className="mb-3 border-l-4 border-red bg-panel px-4 py-3 text-sm leading-relaxed">
              ⚠ {failure}
            </p>
          )}
          <button type="submit" disabled={Boolean(blocked) || sending} className={primaryButton}>
            {action}
          </button>
        </div>
      </form>
    </>
  );
}
