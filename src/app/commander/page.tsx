import type { Metadata } from "next";
import Link from "next/link";
import { box } from "@/config/box";
import { getDb } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { getOpenWeek } from "@/lib/orders";
import { getPaymentProvider } from "@/lib/payment";
import { nextCutoff } from "@/lib/schedule";
import { OrderForm } from "./OrderForm";

export const metadata: Metadata = {
  title: "Commander",
  description: `Réserve ta box du lundi à ${box.city}.`,
  alternates: { canonical: "/commander" },
};

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
      <h1 className="font-display text-3xl">{title}</h1>
      <p className="max-w-sm leading-relaxed text-ash">{text}</p>
      <Link href="/" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">
        Revenir à l’accueil
      </Link>
    </main>
  );
}

export default async function OrderPage() {
  const db = getDb();
  const provider = getPaymentProvider();
  if (!db || !provider) {
    return <Notice title="Bientôt." text="Les commandes en ligne ne sont pas encore ouvertes." />;
  }

  const now = new Date();
  const week = await getOpenWeek(db, now);
  const simulation = provider.name === "simulation";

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
