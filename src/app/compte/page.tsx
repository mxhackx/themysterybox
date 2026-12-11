/* eslint-disable @next/next/no-img-element -- voir Marmite */
import type { Metadata } from "next";
import Link from "next/link";
import { CodeLogin } from "@/components/CodeLogin";
import { Footer } from "@/components/Footer";
import { MysteryImage } from "@/components/MysteryImage";
import { OrderLink } from "@/components/OrderLink";
import { listOrders, type Account } from "@/lib/accounts";
import { getDb } from "@/lib/db";
import { dishPhotoUrl } from "@/lib/dishes";
import { formatDay } from "@/lib/format";
import { invoicePath, receiptPath } from "@/lib/links";
import { currentAccount } from "@/lib/session";
import { confirmCode, logout, sendCode } from "./actions";
import { PhotoPicker } from "./PhotoPicker";

export const metadata: Metadata = {
  title: "Mon compte",
  alternates: { canonical: "/compte" },
  robots: { index: false },
};

const STATUS = { paid: "Payée", delivered: "Livrée", pending: "Paiement en attente" };

async function Profile({ account }: { account: Account }) {
  const orders = await listOrders(getDb()!, account.id, new Date());

  return (
    <>
      <div className="flex flex-col items-center gap-1 text-center">
        <PhotoPicker hasPhoto={account.hasPhoto} />
        <h1 className="font-display text-3xl">
          {account.firstName} {account.lastName}
        </h1>
        <p className="text-sm text-ash">{account.email}</p>
      </div>

      <section aria-labelledby="commandes" className="flex flex-col gap-4">
        <h2 id="commandes" className="font-display text-xl">
          Mes box
        </h2>
        {orders.length === 0 && <p className="text-ash">Aucune box pour le moment.</p>}
        <ul className="flex flex-col gap-3">
          {orders.map((order) => (
            <li key={order.id} className="overflow-hidden rounded-3xl bg-panel">
              {order.photo ? (
                <img src={dishPhotoUrl(order.photo.weekId, order.photo.version)} alt="" width={800} height={450} loading="lazy" className="aspect-video w-full object-cover" />
              ) : (
                <MysteryImage />
              )}
              <p className="px-5 pt-4 font-display text-2xl leading-tight break-words">
                <span className="sr-only">Plat : </span>
                {order.dish ?? "(Inconnue)"}
              </p>
              <div className="p-5 pt-2">
                <p className="font-extrabold first-letter:uppercase">
                  {formatDay(new Date(`${order.deliveryDate}T12:00:00Z`))}, {order.time}
                </p>
                <p className="text-sm text-ash">
                  {order.quantity} box · {STATUS[order.status]}
                </p>
                {order.status === "paid" && order.code && (
                  <p className="mt-2 text-sm">
                    Code livreur : <strong className="text-2xl tracking-[0.2em] text-amber">{order.code}</strong>
                  </p>
                )}
                {order.status !== "pending" && (
                  <p className="mt-1 flex gap-5 text-sm font-extrabold">
                    <Link href={receiptPath(order.id)} className="inline-flex min-h-11 items-center underline underline-offset-4">
                      Reçu
                    </Link>
                    <Link href={invoicePath(order.id)} className="inline-flex min-h-11 items-center underline underline-offset-4">
                      Facture
                    </Link>
                  </p>
                )}
                {order.clues && (
                  <dl className="mt-4 flex flex-col gap-3 border-t border-hairline pt-4">
                    {order.clues.map((clue, i) =>
                      // Plat dévoilé : un indice jamais écrit n'est plus à attendre.
                      !clue && order.dish ? null : (
                      <div key={i}>
                        <dt className="text-[13px] font-extrabold text-amber">Indice {i + 1}</dt>
                        <dd className={`leading-relaxed ${clue ? "font-bold" : "text-sm text-muted"}`}>
                          {clue ? `« ${clue} »` : i === 2 ? `Rendez-vous ${order.clue3At}.` : "Pas encore publié."}
                        </dd>
                      </div>
                      ),
                    )}
                  </dl>
                )}
              </div>
            </li>
          ))}
        </ul>
        <div className="flex justify-center pt-3">
          <OrderLink>Réserve ta box</OrderLink>
        </div>
      </section>

      <form action={logout} className="flex justify-center">
        <button type="submit" className="min-h-11 cursor-pointer text-sm font-bold underline">
          Me déconnecter
        </button>
      </form>
    </>
  );
}

export default async function AccountPage() {
  const account = await currentAccount();
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-6 py-6">
        <Link href="/" className="inline-flex min-h-11 items-center self-start text-sm font-extrabold">
          Accueil
        </Link>
        {account ? (
          <Profile account={account} />
        ) : (
          <CodeLogin
            title="Retrouve ton compte"
            intro="Pas de mot de passe : on t’envoie un code par e-mail."
            note="Ton compte est créé tout seul à ta première commande."
            sendCode={sendCode}
            confirmCode={confirmCode}
          />
        )}
      </main>
      <Footer className="py-2" />
    </>
  );
}
