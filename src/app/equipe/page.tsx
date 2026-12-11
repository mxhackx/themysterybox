import type { Metadata } from "next";
import Link from "next/link";
import { CodeLogin } from "@/components/CodeLogin";
import { box } from "@/config/box";
import { chefPhotoUrl, getChef } from "@/lib/chef";
import { getDb } from "@/lib/db";
import { getLlm } from "@/lib/llm";
import { dishPhotoUrl } from "@/lib/dishes";
import { formatDay, formatPrice } from "@/lib/format";
import { getDashboard, listWeeks, nextTimetable } from "@/lib/team";
import { currentTeamEmail } from "@/lib/team-session";
import { confirmTeamCode, prepareWeek, sendTeamCode, teamLogout } from "./actions";
import { ChefForm } from "./ChefForm";
import { DishPhotoForm } from "./DishPhotoForm";
import { OrderList } from "./OrderList";
import { WeekForm } from "./WeekForm";

export const metadata: Metadata = {
  title: "Équipe",
  alternates: { canonical: "/equipe" },
  robots: { index: false, follow: false },
};

const day = (iso: string) => formatDay(new Date(`${iso}T12:00:00Z`));
const panel = "flex flex-col gap-4 rounded-2xl border border-hairline p-5 md:p-6";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-hairline p-5">
      <dt className="text-[13px] font-bold text-muted">{label}</dt>
      <dd className="font-display text-2xl sm:text-3xl">{value}</dd>
    </div>
  );
}

const VIEWS = [
  { id: "commandes", label: "Commandes" },
  { id: "semaine", label: "La semaine" },
  { id: "remboursements", label: "Paiements sans box" },
  { id: "chef", label: "Le chef" },
] as const;

type View = (typeof VIEWS)[number]["id"];

/* Ligne de la barre latérale : l'élément courant est en couleur. */
const item = (on: boolean) =>
  `flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 text-sm font-bold whitespace-nowrap ${on ? "bg-flame text-night" : "hover:bg-hairline"}`;
const group = "px-3 text-xs font-extrabold text-muted uppercase max-md:sr-only";
const row = "flex flex-wrap gap-1 md:flex-col md:flex-nowrap";

async function Team({ semaine, creneau, view }: { semaine: number | null; creneau: number | null; view: View }) {
  const db = getDb()!;
  const now = new Date();
  const [data, weeks, next, chef] = await Promise.all([
    getDashboard(db, semaine, now),
    listWeeks(db),
    nextTimetable(db, now),
    view === "chef" ? getChef(db) : null,
  ]);
  const title = VIEWS.find((v) => v.id === view)!.label;

  return (
    <div className="admin flex flex-1 flex-col md:flex-row">
      {/* En haut sur téléphone, à gauche dès que l'écran est assez large. */}
      <aside className="flex flex-col gap-4 border-b border-hairline p-3 md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0 md:overflow-y-auto md:border-r md:border-b-0">
        <p className="px-3 pt-2 text-sm font-extrabold">
          {box.name} <span className="text-muted">· Équipe</span>
        </p>

        <nav aria-label="Rubriques" className={row}>
          {VIEWS.map((v) => (
            <Link
              key={v.id}
              href={`/equipe?vue=${v.id}${data ? `&semaine=${data.week.id}` : ""}`}
              aria-current={v.id === view ? "page" : undefined}
              className={item(v.id === view)}
            >
              {v.label}
              {v.id === "remboursements" && Boolean(data?.refunds.length) && (
                <span className="rounded-full bg-red px-2 text-xs text-night">{data!.refunds.length}</span>
              )}
            </Link>
          ))}
        </nav>

        <nav aria-label="Semaines" className="flex flex-col gap-1">
          <p className={group}>Semaines</p>
          <div className={row}>
            {weeks.map((w) => (
              <Link
                key={w.id}
                href={`/equipe?vue=${view}&semaine=${w.id}`}
                aria-current={w.id === data?.week.id ? "true" : undefined}
                // Gris : la couleur désigne la rubrique ouverte.
                className={`${item(false)} ${w.id === data?.week.id ? "bg-hairline" : ""}`}
              >
                <span className="inline-block first-letter:uppercase">{day(w.deliveryDate)}</span>
              </Link>
            ))}
          </div>
          <form action={prepareWeek}>
            <button type="submit" className="min-h-11 w-full cursor-pointer rounded-xl border border-dashed border-line px-3 text-left text-sm font-extrabold">
              + Préparer le {day(next.day)}
            </button>
          </form>
        </nav>

        <form action={teamLogout} className="md:mt-auto">
          <button type="submit" className="min-h-11 cursor-pointer px-3 text-sm font-bold underline">
            Me déconnecter
          </button>
        </form>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col gap-6 px-5 py-6 md:px-8">
        <h1 className="font-display text-3xl">
          {title}
          {data && view !== "chef" && <span className="block text-base font-bold text-muted first-letter:uppercase">{day(data.week.deliveryDate)}</span>}
        </h1>

        {chef && (
          <section aria-label="Le chef" className={`${panel} max-w-2xl`}>
            <ChefForm name={chef.name} presentation={chef.presentation} photoUrl={chefPhotoUrl(chef)} />
          </section>
        )}

        {!data && view !== "chef" && <p className="text-ash">Aucune semaine. Prépare la première depuis la barre.</p>}

        {data && view === "commandes" && (
          <>
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              <Stat label="Box payées" value={`${data.confirmed} sur ${data.week.capacity}`} />
              <Stat label="Box livrées" value={`${data.delivered} sur ${data.confirmed}`} />
              <Stat label="Paiements en cours" value={String(data.pending)} />
            </dl>
            <section aria-label="Suivi des commandes" className="flex flex-col gap-4">
              <OrderList data={data} slotId={data.slots.find((s) => s.id === creneau)?.id} />
            </section>
          </>
        )}

        {data && view === "semaine" && (
          <section aria-label="La semaine" className={`${panel} max-w-2xl`}>
            <WeekForm canGenerate={getLlm() !== null} week={data.week} slots={data.slots} />
            <div className="mt-6 border-t border-hairline pt-6">
              <DishPhotoForm
                key={data.week.id}
                weekId={data.week.id}
                photoUrl={data.week.photoVersion === null ? null : dishPhotoUrl(data.week.id, data.week.photoVersion)}
              />
            </div>
          </section>
        )}

        {data && view === "remboursements" && (
          <section aria-label="Paiements sans box" className={`${panel} max-w-2xl`}>
            {data.refunds.length === 0 ? (
              <p className="text-ash">Aucun pour cette semaine.</p>
            ) : (
              <>
                <p className="text-sm text-ash">Ces clients ont payé après la libération de leur place : ils n’auront pas de box. Rends-leur l’argent depuis FeexPay.</p>
                <ul className="flex flex-col">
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
    const { semaine, creneau, vue } = await searchParams;
    const view = VIEWS.find((v) => v.id === vue)?.id ?? "commandes";
    return <Team semaine={id(semaine)} creneau={id(creneau)} view={view} />;
  }
  return (
    <main className="admin mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10">
      <CodeLogin title="Espace équipe" intro="Réservé à la cuisine et aux livreurs." sendCode={sendTeamCode} confirmCode={confirmTeamCode} />
    </main>
  );
}
