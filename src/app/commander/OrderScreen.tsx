import { getCheckoutDetails } from "@/lib/accounts";
import { getDb } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { getOpenWeek } from "@/lib/orders";
import { getPaymentProvider } from "@/lib/payment";
import { nextCutoff } from "@/lib/schedule";
import { currentAccount } from "@/lib/session";
import { OrderForm } from "./OrderForm";
import { CloseButton } from "./Shells";

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
      <h1 className="font-display text-3xl">{title}</h1>
      <p className="max-w-sm leading-relaxed text-ash">{text}</p>
      <CloseButton className="min-h-11 font-bold underline underline-offset-4">
        Revenir à l’accueil
      </CloseButton>
    </div>
  );
}

export async function OrderScreen() {
  const db = getDb();
  const provider = getPaymentProvider();
  if (!db || !provider) {
    return <Notice title="Bientôt." text="Les commandes en ligne ne sont pas encore ouvertes." />;
  }

  const now = new Date();
  const week = await getOpenWeek(db, now);
  const simulation = provider.name === "simulation";
  const account = await currentAccount();
  const known = account ? await getCheckoutDetails(db, account.id) : null;

  // Une commande en cours reste suivie même si la box est complète ou fermée.
  const closed = !week
    ? {
        title: "C’est fermé.",
        text: `Les commandes ferment le lundi à 12h30. Prochaine box : ${formatDay(nextCutoff(now))}.`,
      }
    : week.remaining === 0
      ? { title: "Complet.", text: "Toutes les boxes de ce lundi sont parties. Reviens la semaine prochaine." }
      : null;

  return (
    <OrderForm
      simulation={simulation}
      known={known}
      closed={closed}
      week={
        week && {
          id: week.id,
          day: formatDay(new Date(`${week.deliveryDate}T12:00:00Z`)),
          price: week.price,
          allergens: week.allergens,
          slots: week.slots,
        }
      }
    />
  );
}
