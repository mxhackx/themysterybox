import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { box } from "@/config/box";
import { getDb } from "@/lib/db";
import { formatDay, formatPrice } from "@/lib/format";
import { invoicePath } from "@/lib/links";
import { getReceipt } from "@/lib/receipt";

export const metadata: Metadata = { title: "Mon reçu", robots: { index: false, follow: false } };

const day = (date: string) => formatDay(new Date(`${date}T12:00:00Z`));

export default async function ReceiptPage({ params }: PageProps<"/recu/[id]">) {
  const db = getDb();
  const receipt = db ? await getReceipt(db, (await params).id) : null;
  if (!receipt) notFound();

  const lines = [
    ["Livraison", `${day(receipt.deliveryDate)}, ${receipt.time}`],
    ["Adresse", receipt.address],
    ["Quantité", `${receipt.quantity} box`],
    ["Payé", `${formatPrice(receipt.amount)} par ${receipt.operator}, le ${day(receipt.paidOn)}`],
  ];

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-6 py-6">
      <Link href="/" className="inline-flex min-h-11 items-center self-start text-sm font-extrabold">
        Accueil
      </Link>
      <div className="rounded-3xl border border-hairline bg-night p-6 shadow-xl">
        <p className="text-sm font-extrabold">{box.name}</p>
        <h1 className="mt-3 font-display text-3xl">{receipt.delivered ? "Box livrée." : "C’est réservé."}</h1>
        <p className="mt-2">{receipt.name}</p>
        <dl className="mt-5 flex flex-col gap-3">
          {lines.map(([label, value]) => (
            <div key={label}>
              <dt className="text-[13px] font-extrabold">{label}</dt>
              <dd className="break-words first-letter:uppercase">{value}</dd>
            </div>
          ))}
        </dl>
        {!receipt.delivered && (
          <div className="mt-6 border-t-2 border-dashed border-line pt-4 text-center">
            <p className="text-sm font-bold">Code à donner au livreur</p>
            <p className="text-5xl font-extrabold tracking-[0.2em]">{receipt.code}</p>
          </div>
        )}
        <p className="mt-5 text-[13px]">Une box payée n’est pas remboursée.</p>
      </div>
      <Link href={invoicePath(receipt.id)} className="btn flex min-h-13 items-center justify-center bg-flame text-night">
        Voir la facture
      </Link>
    </main>
  );
}
