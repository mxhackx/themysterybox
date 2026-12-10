import Link from "next/link";
import { box } from "@/config/box";
import { ALLERGIES } from "@/lib/allergies";
import { getDb } from "@/lib/db";
import { formatDay, formatPrice } from "@/lib/format";
import { getOpenWeek } from "@/lib/orders";
import { nextCutoff } from "@/lib/schedule";

const monday = [
  { time: "12h30", text: "Les commandes ferment." },
  { time: "15h", text: "La cheffe cuisine ce qui a été commandé." },
  { time: "18h–20h", text: "La box arrive chaude, dans ton créneau." },
];

const title = "font-display text-3xl sm:text-4xl";
const navLink = "py-3 font-display text-[15px] uppercase hover:opacity-85";
const orderButton =
  "inline-flex min-h-12 items-center rounded-full border-2 border-b-[6px] border-cream bg-crimson px-7 text-sm font-extrabold uppercase hover:opacity-85";

/** La page reste consultable si la base est absente ou en panne. */
async function openWeek(now: Date) {
  const db = getDb();
  if (!db) return null;
  try {
    return await getOpenWeek(db, now);
  } catch (error) {
    console.error("Lecture de la semaine impossible", error);
    return null;
  }
}

const clueDays = ["", "Jeudi à 12h", "Samedi à 12h"];

function ThisWeek({ allergens, clues }: { allergens: string[]; clues: (string | null)[] }) {
  const names = allergens
    .map((id) => ALLERGIES.find((a) => a.id === id)?.label.toLowerCase() ?? id)
    .join(", ");

  return (
    <section id="semaine" aria-labelledby="semaine-titre" className="pt-14">
      <h2 id="semaine-titre" className={`${title} text-center`}>
        Cette semaine
      </h2>
      <ul className="mt-8 grid gap-6 text-center md:grid-cols-3">
        {clues.map((clue, i) => (
          <li key={i} className="flex min-h-56 flex-col items-center justify-center gap-4 rounded-[20px] bg-panel p-7">
            <p className="font-display text-lg">Indice {i + 1}</p>
            {clue ? (
              <p className="text-2xl leading-snug font-extrabold">« {clue} »</p>
            ) : (
              <p className="text-sm font-bold text-ash uppercase">{clueDays[i] || "Bientôt"}</p>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-6 rounded-[36px] bg-garnet px-7 py-10 text-center">
        <p className="text-[13px] font-extrabold uppercase">Le menu est secret, pas les allergènes</p>
        <p className="mt-4 font-display text-3xl leading-tight first-letter:uppercase">{names || "Aucun déclaré"}</p>
      </div>
    </section>
  );
}

export default async function Home() {
  const now = new Date();
  const week = await openWeek(now);
  const delivery = formatDay(week ? new Date(`${week.deliveryDate}T12:00:00Z`) : nextCutoff(now));

  return (
    <>
      <header className="mx-auto flex w-full max-w-[1160px] items-center justify-between gap-4 px-6 py-4">
        <p className="font-display text-xl leading-none">
          La box
          <br />
          du lundi
        </p>
        <nav aria-label="Sections" className="hidden gap-7 md:flex">
          <a href="#cheffe" className={navLink}>
            La cheffe
          </a>
          {week && (
            <a href="#semaine" className={navLink}>
              La semaine
            </a>
          )}
          <a href="#lundi" className={navLink}>
            Ton lundi
          </a>
        </nav>
        <Link
          href="/commander"
          className="inline-flex min-h-11 items-center rounded-full bg-cream px-5 text-sm font-extrabold text-night hover:opacity-85"
        >
          Commander
        </Link>
      </header>

      <main className="mx-auto w-full max-w-[1160px] flex-1 px-6">
        <section
          aria-labelledby="une"
          className="flex min-h-[32rem] flex-col items-center justify-center gap-5 rounded-[36px] bg-radial-[at_50%_115%] from-wine via-dusk to-panel px-5 py-12 text-center"
        >
          <p className="text-[13px] font-extrabold uppercase">La box du {delivery}</p>
          <h1 id="une" className="font-display text-[2.5rem] leading-[1.08] sm:text-6xl">
            Lundi soir.
            <br />
            Tu ouvres.
            <br />
            Tu devines.
          </h1>
          <p className="max-w-sm leading-relaxed text-ash">
            Un seul plat, gardé secret. Il arrive chaud chez toi à {box.city}.
          </p>
          <Link href="/commander" className={orderButton}>
            Réserve ta box
          </Link>
          <p className="text-sm font-extrabold">{formatPrice(box.priceXof)}, livraison comprise</p>
        </section>

        <section
          id="cheffe"
          aria-labelledby="cheffe-titre"
          className="mt-12 grid overflow-hidden rounded-[36px] bg-panel md:grid-cols-2"
        >
          <figure className="flex flex-col justify-center gap-4 bg-crimson px-7 py-12 text-center">
            <blockquote className="font-display text-3xl leading-tight">
              « Je ne te dis rien. Goûte d’abord. »
            </blockquote>
            <figcaption className="text-sm font-extrabold">La cheffe</figcaption>
          </figure>
          <div className="flex flex-col items-start justify-center gap-4 px-7 py-10">
            <p className="text-[13px] font-extrabold uppercase">La cheffe</p>
            <h2 id="cheffe-titre" className={title}>
              {box.chef}
            </h2>
            <p className="max-w-md leading-relaxed text-ash">
              Chaque semaine, elle choisit un seul plat et met toute son attention dedans. Toi, tu
              ne le découvres qu’en ouvrant ta box.
            </p>
          </div>
        </section>

        {week && <ThisWeek allergens={week.allergens} clues={week.clues} />}

        <section id="lundi" aria-labelledby="lundi-titre" className="py-16">
          <h2 id="lundi-titre" className={`${title} text-center`}>
            Ton lundi
          </h2>
          <ol className="mt-8 grid gap-6 text-center md:grid-cols-3">
            {monday.map((step) => (
              <li key={step.time} className="rounded-[28px] bg-panel px-6 py-8">
                <p className="font-display text-4xl">{step.time}</p>
                <p className="mt-3 leading-relaxed text-ash">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-[1160px] border-t border-hairline px-6 py-8 text-sm text-ash">
        {box.name} · {box.city}
      </footer>
    </>
  );
}
