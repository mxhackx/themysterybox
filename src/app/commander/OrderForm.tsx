"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { FormBox } from "@/components/FormBox";
import { conflicts } from "@/lib/allergies";
import { formatPrice } from "@/lib/format";
import { fieldErrors, OPERATORS, type Details } from "@/lib/order-input";
import type { SlotAvailability } from "@/lib/orders";
import { placeOrder, type PlaceOrderResult } from "./actions";
import { AllergyStep } from "./AllergyStep";
import { useClose } from "./close";
import { DetailsStep } from "./DetailsStep";
import { emptyState, loadState, saveState, type FormData, type FormState } from "./form-state";
import { PaymentStatus } from "./PaymentStatus";
import { QuantityStep } from "./QuantityStep";
import { CloseButton } from "./Shells";
import { SlotStep } from "./SlotStep";
import { primaryButton } from "./ui";

type Props = {
  week: { id: number; day: string; price: number; allergens: string[]; slots: SlotAvailability[] } | null;
  closed: { title: string; text: string } | null;
  simulation: boolean;
  /** Infos du client connecté : on ne les redemande pas. */
  known: Details | null;
};

type Failure = Extract<PlaceOrderResult, { ok: false }>["error"];

const FAILURES: Record<Failure, string> = {
  closed: "Les commandes viennent de fermer.",
  allergy: "La box contient un de tes allergènes.",
  sold_out: "Il ne reste plus assez de box.",
  slot_full: "Ce créneau n’a plus assez de places. Choisis une autre heure.",
  pending: "Un paiement est déjà en cours pour ce numéro. Réessaie dans 10 minutes.",
  too_many: "Trop de commandes en attente depuis cette connexion. Réessaie dans 10 minutes.",
  invalid: "Vérifie tes informations.",
  unavailable: "Les commandes sont indisponibles pour le moment.",
  payment: "La demande de paiement n’est pas partie. Réessaie.",
  phone: "Ce numéro est refusé. Vérifie qu’il correspond à l’opérateur choisi.",
  test_number: "Mode test : utilise un numéro qui finit par 00 (accepté) ou 01 (refusé).",
};

const TITLES = { 1: "Une allergie ?", 2: "Quelle heure ?", 3: "Infos et paiement" };

// Deux étapes : allergies et horaire, puis infos et paiement.
const PAGES: readonly (readonly FormState["step"][])[] = [[1, 2], [3]];

const subscribe = () => () => {};

/** Le formulaire lit sessionStorage : on ne l'affiche qu'une fois dans le navigateur. */
export function OrderForm(props: Props) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  return ready ? <Form {...props} /> : <p className="m-auto text-ash">Chargement…</p>;
}

/** Reprend les réponses gardées ; pour un autre compte, on repart de ses infos. */
function initialState(known: Details | null): FormState {
  const saved = loadState();
  return known && saved.data.email !== known.email ? { ...saved, data: { ...saved.data, ...known } } : saved;
}

function Form({ week, closed, simulation, known }: Props) {
  const [state, setState] = useState(() => initialState(known));
  const [attempted, setAttempted] = useState(false);
  const [failure, setFailure] = useState("");
  const [sending, startSending] = useTransition();
  const { step, data, orderId } = state;
  // Un compte incomplet (nom ou numéro illisible) repasse par le formulaire entier.
  const identity = known && fieldErrors(known);
  const recap =
    identity && !(identity.firstName || identity.lastName || identity.email || identity.phone) ? known : null;
  const close = useClose();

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
        price={week ? week.price * data.quantity : null}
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

  const slot = week.slots.find((s) => s.id === data.slotId && s.remaining >= data.quantity);
  const total = week.price * data.quantity;
  const allergyBlock = conflicts(data.allergies, data.otherAllergy, week.allergens).length > 0;
  const allergyMissing = !data.allergies.length
    ? "Dis-nous tes allergies"
    : data.allergies.includes("autre") && !data.otherAllergy.trim()
      ? "Précise ton allergie"
      : "";

  // On ne reste jamais sur une étape dont les précédentes ne sont plus valides.
  const current = allergyBlock || allergyMissing ? 1 : !slot && step === 3 ? 2 : step;

  const page = PAGES.findIndex((sections) => sections.includes(current));
  const sections = PAGES[page];

  const allergyReason = allergyBlock ? "Commande impossible" : allergyMissing;
  const blocked =
    (sections.includes(1) && allergyReason) ||
    (sections.includes(2) && !slot ? "Choisis une heure" : "");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (blocked || sending) return;
    if (current !== 3) return goTo(PAGES[page + 1][0]);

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
    : blocked || (current === 3 ? `Payer ${formatPrice(total)}` : "Continuer");

  return (
    <>
      <div className="flex px-6 pt-2 text-sm font-extrabold">
        <CloseButton className="min-h-11">Fermer</CloseButton>
      </div>

      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        {/* Titre hors de la zone défilante : la box garde son élan d'une étape à l'autre. */}
        <div className="flex items-center justify-between gap-3 px-6 pt-3 pb-1">
          <h1 className="font-display text-[28px] leading-tight">
            {current === 3 && recap ? "Paiement" : TITLES[sections[0]]}
          </h1>
          <FormBox step={page} steps={PAGES.length} />
        </div>
        {/* `key` : chaque étape repart du haut. */}
        <div key={page} className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-x-hidden overflow-y-auto px-6 pt-2 pb-2">
          {sections.includes(1) && (
            <AllergyStep
              selected={data.allergies}
              other={data.otherAllergy}
              boxAllergens={week.allergens}
              onChange={patch}
            />
          )}
          {sections.includes(2) && (
            <div className="mt-4">
              <QuantityStep quantity={data.quantity} onChange={(quantity) => patch({ quantity })} />
            </div>
          )}
          {sections.length > 1 && (
            <h2 className="mt-4 font-display text-[28px] leading-tight">{TITLES[2]}</h2>
          )}
          {sections.includes(2) && (
            <SlotStep day={week.day} slots={week.slots} selected={data.slotId} quantity={data.quantity} onSelect={(slotId) => patch({ slotId })} />
          )}
          {current === 3 && (
            <>
              <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <span className="text-sm text-ash">{data.quantity} box mystère · {week.day} à {slot?.time}</span>
                <strong className="text-[22px] whitespace-nowrap">{formatPrice(total)}</strong>
              </div>
              <DetailsStep details={data} known={recap} showAll={attempted} onChange={patch} />
            </>
          )}
        </div>
        <div className="px-6 pt-2.5 pb-2">
          {failure && (
            <p role="alert" className="mb-3 border-l-4 border-flame bg-panel px-4 py-3 text-sm leading-relaxed">
              ⚠ {failure}
            </p>
          )}
          {current === 3 && <p className="mb-2 text-center text-[13px] text-ash">Une box payée n’est pas remboursée.</p>}
          <button type="submit" disabled={Boolean(blocked) || sending} className={primaryButton}>
            {action}
          </button>
          <div className="flex min-h-11 items-center justify-between text-sm font-extrabold">
            {page > 0 ? (
              <button type="button" onClick={() => goTo(PAGES[page - 1][0])} className="min-h-11 cursor-pointer">
                ← Retour
              </button>
            ) : (
              <span />
            )}
            <p className="text-ash">
              <span className="sr-only">Étape </span>
              {page + 1}/{PAGES.length}
            </p>
          </div>
        </div>
      </form>
    </>
  );
}
