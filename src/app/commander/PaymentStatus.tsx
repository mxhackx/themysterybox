import { useEffect, useState } from "react";
import { RevealBox } from "@/components/RevealBox";
import { formatDay, formatPrice } from "@/lib/format";
import type { OrderStatus } from "@/lib/orders";
import { receiptPath } from "@/lib/links";
import { checkOrder, simulatePayment } from "./actions";
import { hint, primaryButton } from "./ui";

type Props = {
  orderId: string;
  operator: string;
  price: number | null;
  simulation: boolean;
  onRetry: () => void;
  onDone: () => void;
};

const ENDED = {
  failed: { title: "Paiement refusé", text: "Rien n’a été débité. Vérifie ton solde et réessaie. Tes infos sont gardées." },
  expired: { title: "Délai dépassé", text: "Les 10 minutes sont écoulées et ta place a été libérée." },
  refund: { title: "Trop tard", text: "Ton paiement est arrivé après la libération de ta place. Il doit t’être remboursé." },
  unknown: { title: "Commande introuvable", text: "Recommence ta réservation." },
} as const;

export function PaymentStatus({ orderId, operator, price, simulation, onRetry, onDone }: Props) {
  const [order, setOrder] = useState<OrderStatus>({ status: "pending" });
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    // Le statut vient du serveur : le navigateur ne confirme jamais un paiement.
    const poll = async () => {
      let next: OrderStatus | null = null;
      try {
        next = await checkOrder(orderId);
      } catch {
        // Réseau coupé : on réessaie.
      }
      if (stopped) return;
      setOffline(!next);
      if (next) setOrder(next);
      if (!next || next.status === "pending") timer = setTimeout(poll, 3000);
    };
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [orderId]);

  const shell = "flex min-h-0 flex-1 flex-col justify-between gap-6 overflow-x-hidden overflow-y-auto px-6 pt-8 pb-6";
  const heading = "font-display text-[28px] leading-tight";

  if (order.status === "paid") {
    return (
      <div className={shell}>
        <div className="flex flex-col gap-4">
          <h1 className={heading}>C’est réservé.</h1>
          <RevealBox clue={order.clue}>
            <div className="w-full animate-appear rounded-2xl border border-hairline bg-night p-5 text-center shadow-xl">
              <p className="text-[13px] font-extrabold">
                {order.quantity} box · {formatDay(new Date(`${order.deliveryDate}T12:00:00Z`))}, {order.time}
              </p>
              <p className="mt-3 text-xs">Code à donner au livreur</p>
              <p className="text-5xl font-extrabold tracking-[0.2em]">{order.code}</p>
            </div>
          </RevealBox>
          <p className="text-sm font-bold">Indice 3 à {order.clue3At}, dans « Mon compte ».</p>
          {/* Nouvel onglet : le ticket reste affiché. */}
          <a href={receiptPath(orderId)} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center self-start font-extrabold underline underline-offset-4">
            Voir mon reçu
          </a>
          <p className={hint}>Fais une capture de cet écran pour garder ton code et ton indice.</p>
        </div>
        <button type="button" onClick={onDone} className={`${primaryButton} shrink-0`}>
          Revenir à l’accueil
        </button>
      </div>
    );
  }

  if (order.status !== "pending") {
    const ended = ENDED[order.status];
    return (
      <div className={shell}>
        <div className="flex flex-col gap-5">
          <h1 className={heading}>{ended.title}</h1>
          <p role="alert" className="border-l-4 border-flame bg-panel px-4 py-3 leading-relaxed">
            ⚠ {ended.text}
          </p>
        </div>
        <button type="button" onClick={onRetry} className={primaryButton}>
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className={shell}>
      <div className="flex flex-col gap-4" aria-live="polite">
        <h1 className={heading}>Valide le paiement</h1>
        <p className="leading-relaxed text-ash">
          Ouvre {operator} sur ton téléphone et valide
          {price ? ` les ${formatPrice(price)}` : " le paiement"}.
        </p>
        <p className={hint}>Ta place est gardée 10 minutes. Ne ferme pas cette page.</p>
        {offline && <p className={hint}>⚠ Connexion perdue, on réessaie.</p>}
        {simulation && (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-dashed border-line p-4">
            <p className="text-xs text-ash">Mode simulation : aucun argent n’est débité.</p>
            {[true, false].map((success) => (
              <button
                key={String(success)}
                type="button"
                onClick={() => simulatePayment(orderId, success)}
                className="min-h-12 cursor-pointer rounded-full border-[1.5px] border-line text-sm font-extrabold"
              >
                {success ? "Simuler un paiement accepté" : "Simuler un paiement refusé"}
              </button>
            ))}
          </div>
        )}
      </div>
      <button type="button" disabled className={primaryButton}>
        En attente…
      </button>
    </div>
  );
}
