import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { box } from "@/config/box";
import { getDb } from "@/lib/db";
import { formatDate, formatDay, formatPrice } from "@/lib/format";
import { receiptPath } from "@/lib/links";
import { getReceipt } from "@/lib/receipt";

export const metadata: Metadata = { title: "Facture", robots: { index: false, follow: false } };

export default async function InvoicePage({ params }: PageProps<"/facture/[id]">) {
  const db = getDb();
  const receipt = db ? await getReceipt(db, (await params).id) : null;
  if (!receipt) notFound();

  const { seller } = box;
  const date = (day: string) => formatDate(new Date(`${day}T12:00:00Z`));
  const label = "text-[11px] font-extrabold tracking-wider text-muted uppercase";

  return (
    // `paper` : fond blanc, à l'écran comme à l'impression.
    <main className="paper mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-6 print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={receiptPath(receipt.id)} className="inline-flex min-h-11 items-center text-sm font-extrabold">
          Revenir au reçu
        </Link>
        <PrintButton label="Imprimer ou enregistrer en PDF" className="min-h-11 cursor-pointer rounded-xl bg-flame px-4 text-sm font-extrabold text-night" />
      </div>

      {/* La feuille : encadrée à l'écran, pleine page à l'impression. */}
      <article className="overflow-hidden rounded-2xl border border-hairline print:rounded-none print:border-0">
        <div className="h-2 bg-flame" />
        <div className="flex flex-col gap-8 p-5 sm:p-10 print:px-0">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <p className="font-display text-2xl">{box.name}</p>
            <div className="sm:text-right">
              <h1 className="text-xl font-extrabold">Facture {receipt.invoice}</h1>
              <p className="text-sm text-ash">{date(receipt.paidOn)}</p>
              <p className="mt-2 inline-block rounded-full border-2 border-flame px-3 py-0.5 text-[13px] font-extrabold text-flame uppercase">Payée</p>
            </div>
          </header>

          <div className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
            <section>
              <h2 className={label}>De</h2>
              <p className="mt-1 font-bold">{seller.name || box.name}</p>
              <p className="text-sm text-ash">{seller.address || box.city}</p>
              <p className="text-sm text-ash">{box.contact}</p>
              {seller.taxId && <p className="text-sm text-ash">IFU : {seller.taxId}</p>}
              {seller.register && <p className="text-sm text-ash">RCCM : {seller.register}</p>}
            </section>
            <section className="min-w-0 break-words">
              <h2 className={label}>Facturé à</h2>
              <p className="mt-1 font-bold">{receipt.name}</p>
              <p className="text-sm text-ash">{receipt.address}</p>
              <p className="text-sm text-ash">{receipt.phone}</p>
              <p className="text-sm text-ash">{receipt.email}</p>
            </section>
          </div>

          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-cream">
                <th scope="col" className={`${label} pb-2`}>Désignation</th>
                <th scope="col" className={`${label} pb-2 text-right`}>Montant</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-hairline align-top">
                <td className="py-4 pr-3">
                  <span className="block font-bold">Box mystère, livraison comprise</span>
                  <span className="block text-sm text-ash">
                    {receipt.quantity} × {formatPrice(receipt.amount / receipt.quantity)}
                  </span>
                  <span className="block text-sm text-ash">
                    Livraison le {formatDay(new Date(`${receipt.deliveryDate}T12:00:00Z`))} à {receipt.time}
                  </span>
                </td>
                <td className="py-4 text-right whitespace-nowrap">{formatPrice(receipt.amount)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="pt-4 pr-3 text-right">Total payé</th>
                <td className="pt-4 text-right text-2xl font-extrabold whitespace-nowrap text-flame">{formatPrice(receipt.amount)}</td>
              </tr>
            </tfoot>
          </table>

          <footer className="border-t border-hairline pt-4 text-[13px] text-ash">
            <p>
              Réglée par {receipt.operator} (mobile money) le {date(receipt.paidOn)}.
            </p>
            <p>Une box payée n’est pas remboursée. Merci et bon appétit.</p>
          </footer>
        </div>
      </article>
    </main>
  );
}
