import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { box } from "@/config/box";
import { getDb } from "@/lib/db";
import { formatDay, formatPrice } from "@/lib/format";
import { getReceipt, receiptPath } from "@/lib/receipt";

export const metadata: Metadata = { title: "Facture", robots: { index: false, follow: false } };

const day = (date: string) => formatDay(new Date(`${date}T12:00:00Z`));

export default async function InvoicePage({ params }: PageProps<"/facture/[id]">) {
  const db = getDb();
  const receipt = db ? await getReceipt(db, (await params).id) : null;
  if (!receipt) notFound();

  const { seller } = box;
  const cell = "border-b border-hairline py-2 align-top";

  return (
    // `paper` : fond blanc, à l'écran comme à l'impression.
    <main className="paper mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-8 print:py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={receiptPath(receipt.id)} className="inline-flex min-h-11 items-center text-sm font-extrabold">
          Revenir au reçu
        </Link>
        <PrintButton label="Imprimer ou enregistrer en PDF" className="min-h-11 cursor-pointer rounded-xl bg-flame px-4 text-sm font-extrabold text-night" />
      </div>

      <header className="flex flex-wrap justify-between gap-6">
        <div>
          <p className="text-lg font-extrabold">{seller.name || box.name}</p>
          <p className="text-sm text-ash">{seller.address || box.city}</p>
          {seller.taxId && <p className="text-sm text-ash">IFU : {seller.taxId}</p>}
          {seller.register && <p className="text-sm text-ash">RCCM : {seller.register}</p>}
        </div>
        <div className="sm:text-right">
          <h1 className="text-2xl font-extrabold">Facture {receipt.invoice}</h1>
          <p className="text-sm text-ash">Émise le {day(receipt.paidOn)} {receipt.paidOn.slice(0, 4)}</p>
        </div>
      </header>

      <section aria-label="Client">
        <h2 className="text-[13px] font-extrabold text-muted uppercase">Facturé à</h2>
        <p className="font-bold">{receipt.name}</p>
        <p className="text-sm break-words">{receipt.address}</p>
        <p className="text-sm break-words">
          {receipt.email} · {receipt.phone}
        </p>
      </section>

      <table className="w-full text-left text-sm">
        <thead>
          <tr className="text-[13px] text-muted">
            <th scope="col" className={cell}>Désignation</th>
            <th scope="col" className={`${cell} px-2 text-right`}>Qté</th>
            <th scope="col" className={`${cell} px-2 text-right`}>Prix unitaire</th>
            <th scope="col" className={`${cell} text-right`}>Montant</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={cell}>
              Box mystère, livraison comprise
              <span className="block text-ash">Livraison le {day(receipt.deliveryDate)}, {receipt.time}</span>
            </td>
            <td className={`${cell} px-2 text-right`}>{receipt.quantity}</td>
            <td className={`${cell} px-2 text-right whitespace-nowrap`}>{formatPrice(receipt.amount / receipt.quantity)}</td>
            <td className={`${cell} text-right whitespace-nowrap`}>{formatPrice(receipt.amount)}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr className="text-base font-extrabold">
            <th scope="row" colSpan={3} className="py-3 text-right">Total payé</th>
            <td className="py-3 text-right whitespace-nowrap">{formatPrice(receipt.amount)}</td>
          </tr>
        </tfoot>
      </table>

      <p className="text-sm text-ash">
        Réglée par {receipt.operator} le {day(receipt.paidOn)}. Une box payée n’est pas remboursée.
      </p>
    </main>
  );
}
