import type { Metadata } from "next";
import Link from "next/link";
import { CodeLogin } from "@/components/CodeLogin";
import { box } from "@/config/box";
import { getDb } from "@/lib/db";
import { formatDay, formatPrice } from "@/lib/format";
import { getDashboard, listWeeks, nextMondayToPrepare } from "@/lib/team";
import { currentTeamEmail } from "@/lib/team-session";
import { confirmTeamCode, prepareWeek, sendTeamCode, teamLogout } from "./actions";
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

async function Team({ semaine, creneau }: { semaine: number | null; creneau: number | null }) {
  const db = getDb()!;
  const now = new Date();
  const [data, weeks, next] = await Promise.all([
    getDashboard(db, semaine, now),
    listWeeks(db),
    nextMondayToPrepare(db, now),
  ]);

  return (
    <main className="admin mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-5 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
        <p className="text-sm font-extrabold">
          {box.name} <span className="text-muted">· Équipe</span>
        </p>
        <form action={teamLogout}>
          <button type="submit" className="min-h-11 cursor-pointer text-sm font-bold underline">
            Me déconnecter
          </button>
        </form>
      </header>

      <h1 className="font-display text-3xl first-letter:uppercase">
        {data ? day(data.week.deliveryDate) : "Aucune semaine"}
      </h1>

      <div className="flex flex-wrap items-center gap-2">
        {weeks.map((w) => (
          <Link
            key={w.id}
            href={`/equipe?semaine=${w.id}`}
            aria-current={w.id === data?.week.id ? "true" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold ${w.id === data?.week.id ? "border-cream bg-cream text-night" : "border-hairline"}`}
          >
            <span className="inline-block first-letter:uppercase">{day(w.deliveryDate)}</span>
          </Link>
        ))}
        <form action={prepareWeek}>
          <button type="submit" className="min-h-11 cursor-pointer rounded-full border border-dashed border-line px-4 text-sm font-extrabold">
            + Préparer le {day(next)}
          </button>
        </form>
      </div>

      {data && (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Commandes payées" value={`${data.confirmed} sur ${data.week.capacity}`} />
            <Stat label="Livraisons validées" value={`${data.delivered} sur ${data.confirmed}`} />
            <Stat label="Paiements en cours" value={String(data.pending)} />
            <Stat label="À rembourser" value={String(data.refunds.length)} />
          </dl>

          {data.refunds.length > 0 && (
            <section aria-labelledby="remboursements" className="rounded-2xl border-2 border-red p-5">
              <h2 id="remboursements" className="font-display text-xl">
                À rembourser
              </h2>
              <ul className="mt-2 text-sm">
                {data.refunds.map((r) => (
                  <li key={r.id}>
                    {r.name} · {r.phone} · {formatPrice(r.amount)}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
            <section aria-labelledby="commandes" className={panel}>
              <h2 id="commandes" className="font-display text-xl">
                Commandes par créneau
              </h2>
              <OrderList data={data} slotId={data.slots.find((s) => s.id === creneau)?.id ?? data.slots[0]?.id} />
            </section>
            <section aria-labelledby="semaine-titre" className={panel}>
              <h2 id="semaine-titre" className="font-display text-xl">
                La semaine
              </h2>
              <WeekForm week={data.week} slots={data.slots} />
            </section>
          </div>
        </>
      )}
    </main>
  );
}

const id = (value: string | string[] | undefined) =>
  typeof value === "string" && /^\d{1,9}$/.test(value) ? Number(value) : null;

export default async function TeamPage({ searchParams }: PageProps<"/equipe">) {
  // L'accès est vérifié avant toute lecture des commandes.
  if (await currentTeamEmail()) {
    const { semaine, creneau } = await searchParams;
    return <Team semaine={id(semaine)} creneau={id(creneau)} />;
  }
  return (
    <main className="admin mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10">
      <CodeLogin title="Espace équipe" intro="Réservé à la cuisine et aux livreurs." sendCode={sendTeamCode} confirmCode={confirmTeamCode} />
    </main>
  );
}
