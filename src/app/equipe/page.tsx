import type { Metadata } from "next";
import Link from "next/link";
import { CodeLogin } from "@/components/CodeLogin";
import { box } from "@/config/box";
import { chefPhotoUrl, getChef } from "@/lib/chef";
import { getDb } from "@/lib/db";
import { getLlm } from "@/lib/llm";
import { dishPhotoUrl } from "@/lib/dishes";
import { formatDay, formatPrice } from "@/lib/format";
import { getDashboard, listClients, listWeeks, nextTimetable } from "@/lib/team";
import { currentTeamEmail } from "@/lib/team-session";
import { confirmTeamCode, prepareWeek, sendTeamCode, teamLogout } from "./actions";
import { ChefForm } from "./ChefForm";
import { ClientList } from "./ClientList";
import { Stats } from "./crm";
import { DishPhotoForm } from "./DishPhotoForm";
import { OrderList } from "./OrderList";
import { card, secondary } from "./ui";
import { WeekForm } from "./WeekForm";

export const metadata: Metadata = {
  title: "Équipe",
  alternates: { canonical: "/equipe" },
  robots: { index: false, follow: false },
};

const day = (iso: string) => formatDay(new Date(`${iso}T12:00:00Z`));

const VIEWS = [
  { id: "commandes", label: "Commandes", icon: "M5 6h14M5 12h14M5 18h9" },
  { id: "clients", label: "Clients", icon: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c.6-3.600 3-5 6-5s5.400 1.400 6 5M16 4.500a3.500 3.500 0 0 1 0 6.500M18 15.500c1.700.800 2.700 2.300 3 4.500" },
  { id: "semaine", label: "La semaine", icon: "M4 7h16v13H4zM4 11h16M8 4v4M16 4v4" },
  { id: "remboursements", label: "Paiements sans box", icon: "M3 7h18v11H3zM3 11h18" },
  { id: "chef", label: "Le chef", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-5 8-5s7 1 8 5" },
] as const;

type View = (typeof VIEWS)[number]["id"];

type TeamProps = {
  semaine: number | null;
  creneau: number | null;
  view: View;
  query: string;
  table: boolean;
  who: "tous" | "fideles";
  sort: "recents" | "depense";
};

async function Team({ semaine, creneau, view, query, table, who, sort }: TeamProps) {
  const db = getDb()!;
  const now = new Date();
  const [data, weeks, next, chef, clients] = await Promise.all([
    getDashboard(db, semaine, now),
    listWeeks(db),
    nextTimetable(db, now),
    view === "chef" ? getChef(db) : null,
    view === "clients" ? listClients(db) : null,
  ]);
  const title = VIEWS.find((v) => v.id === view)!.label;
  // Les clients et le chef ne dépendent pas d'une semaine.
  const weekly = view !== "chef" && view !== "clients";

  return (
    <div className="admin flex flex-1 flex-col bg-hairline/40 md:flex-row">
      {/* En haut sur téléphone, à gauche dès que l'écran est assez large. */}
      <aside className="border-b border-hairline bg-night md:w-60 md:shrink-0 md:border-r md:border-b-0">
        <div className="flex flex-col gap-2 p-3 md:sticky md:top-0 md:h-dvh md:gap-5">
          <div className="flex items-center justify-between gap-3 px-2 md:pt-2">
            <p className="leading-tight font-extrabold">
              {box.name}
              <span className="block text-xs text-muted">Équipe</span>
            </p>
            <form action={teamLogout} className="md:hidden">
              <button type="submit" className="min-h-11 cursor-pointer text-[13px] font-bold underline">
                Me déconnecter
              </button>
            </form>
          </div>

          <nav aria-label="Rubriques" className="flex gap-1 overflow-x-auto md:flex-col">
            {VIEWS.map((v) => (
              <Link
                key={v.id}
                href={`/equipe?vue=${v.id}${data ? `&semaine=${data.week.id}` : ""}`}
                aria-current={v.id === view ? "page" : undefined}
                className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl px-3 text-sm font-bold whitespace-nowrap ${v.id === view ? "bg-flame text-night" : "text-ash hover:bg-hairline"}`}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px] shrink-0 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round] max-md:hidden">
                  <path d={v.icon} />
                </svg>
                {v.label}
                {v.id === "remboursements" && Boolean(data?.refunds.length) && (
                  <span className="ml-auto rounded-full bg-red px-2 text-xs text-night">{data!.refunds.length}</span>
                )}
              </Link>
            ))}
          </nav>

          <form action={teamLogout} className="mt-auto max-md:hidden">
            <button type="submit" className="min-h-11 cursor-pointer px-3 text-sm font-bold text-muted underline">
              Me déconnecter
            </button>
          </form>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl">{title}</h1>
          {weekly && (
            // `key` : le menu se referme quand on change de semaine ou de rubrique.
            <details key={`${view}-${data?.week.id}`} className="relative">
              <summary className={`${secondary} list-none gap-2 bg-night [&::-webkit-details-marker]:hidden`}>
                <span className="inline-block first-letter:uppercase">{data ? day(data.week.deliveryDate) : "Aucune semaine"}</span>
                <span aria-hidden="true">▾</span>
              </summary>
              <div className="absolute right-0 z-20 mt-1 flex w-64 flex-col rounded-2xl border border-hairline bg-night p-1 shadow-xl max-sm:right-auto max-sm:left-0">
                <nav aria-label="Semaines" className="flex max-h-72 flex-col overflow-y-auto">
                  {weeks.map((w) => (
                    <Link
                      key={w.id}
                      href={`/equipe?vue=${view}&semaine=${w.id}`}
                      aria-current={w.id === data?.week.id ? "true" : undefined}
                      className={`flex min-h-11 shrink-0 items-center rounded-xl px-3 text-sm font-bold hover:bg-hairline ${w.id === data?.week.id ? "bg-hairline" : ""}`}
                    >
                      <span className="inline-block first-letter:uppercase">{day(w.deliveryDate)}</span>
                    </Link>
                  ))}
                </nav>
                <form action={prepareWeek} className="border-t border-hairline pt-1">
                  <button type="submit" className="min-h-11 w-full cursor-pointer rounded-xl px-3 text-left text-sm font-extrabold text-flame hover:bg-hairline">
                    + Préparer le {day(next.day)}
                  </button>
                </form>
              </div>
            </details>
          )}
        </header>

        {chef && <ChefForm name={chef.name} presentation={chef.presentation} photoUrl={chefPhotoUrl(chef)} />}

        {!data && weekly && <p className="text-ash">Aucune semaine. Prépare la première avec le menu en haut.</p>}

        {clients && <ClientList clients={clients} query={query} who={who} sort={sort} />}

        {data && view === "commandes" && (
          <>
            <Stats
              items={[
                { label: "Encaissé", value: formatPrice(data.orders.reduce((sum, o) => sum + o.amount, 0)), hint: `${data.orders.length} commande${data.orders.length > 1 ? "s" : ""}`, tone: "violet" },
                { label: "Box payées", value: String(data.confirmed), hint: `sur ${data.week.capacity}`, tone: "flame" },
                { label: "Box livrées", value: String(data.delivered), hint: `sur ${data.confirmed}`, tone: "azure" },
                { label: "Paiements en cours", value: String(data.pending), hint: "places gardées 10 min", tone: "red" },
              ]}
            />
            <section aria-label="Suivi des commandes" className="flex min-w-0 flex-col gap-3">
              <OrderList data={data} slotId={data.slots.find((s) => s.id === creneau)?.id} query={query} table={table} />
            </section>
          </>
        )}

        {data && view === "semaine" && (
          <section aria-label="La semaine" className="flex max-w-6xl flex-col gap-4">
            <DishPhotoForm
              key={data.week.id}
              weekId={data.week.id}
              photoUrl={data.week.photoVersion === null ? null : dishPhotoUrl(data.week.id, data.week.photoVersion)}
            />
            <WeekForm canGenerate={getLlm() !== null} week={data.week} slots={data.slots} />
          </section>
        )}

        {data && view === "remboursements" && (
          <section aria-label="Paiements sans box" className={`${card} max-w-3xl`}>
            {data.refunds.length === 0 ? (
              <p className="text-ash">Aucun pour cette semaine.</p>
            ) : (
              <>
                <p className="text-sm text-ash">Ces clients ont payé après la libération de leur place : ils n’auront pas de box. Rends-leur l’argent depuis FeexPay.</p>
                <ul className="mt-3 flex flex-col">
                  {data.refunds.map((r) => (
                    <li key={r.id} className="flex flex-wrap justify-between gap-2 border-t border-hairline py-3">
                      <span className="font-extrabold">{r.name}</span>
                      <span>
                        {r.phone} · {formatPrice(r.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

const id = (value: string | string[] | undefined) =>
  typeof value === "string" && /^\d{1,9}$/.test(value) ? Number(value) : null;

export default async function TeamPage({ searchParams }: PageProps<"/equipe">) {
  // L'accès est vérifié avant toute lecture des commandes.
  if (await currentTeamEmail()) {
    const { semaine, creneau, vue, q, affichage, qui, tri } = await searchParams;
    const view = VIEWS.find((v) => v.id === vue)?.id ?? "commandes";
    return (
      <Team
        semaine={id(semaine)}
        creneau={id(creneau)}
        view={view}
        query={typeof q === "string" ? q.slice(0, 80) : ""}
        table={affichage === "tableau"}
        who={qui === "fideles" ? "fideles" : "tous"}
        sort={tri === "depense" ? "depense" : "recents"}
      />
    );
  }
  return (
    <main className="admin flex flex-1 flex-col items-center justify-center bg-hairline/40 px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-hairline bg-night p-6 md:p-8">
        <p className="mb-6 text-sm font-extrabold text-flame">{box.name}</p>
        <CodeLogin title="Espace équipe" intro="Réservé à la cuisine et aux livreurs." sendCode={sendTeamCode} confirmCode={confirmTeamCode} />
      </div>
    </main>
  );
}
