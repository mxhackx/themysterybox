/* eslint-disable @next/next/no-img-element -- voir Marmite */
import Link from "next/link";
import { Countdown } from "@/components/Countdown";
import { HeroSlider } from "@/components/HeroSlider";
import { Marmite } from "@/components/Marmite";
import { OrderLink } from "@/components/OrderLink";
import { box } from "@/config/box";
import { ALLERGIES } from "@/lib/allergies";
import { getDb } from "@/lib/db";
import { formatDay, formatPrice } from "@/lib/format";
import { getOpenWeek } from "@/lib/orders";
import { nextCutoff } from "@/lib/schedule";

const monday = [
  { time: "12h30", text: "Les commandes ferment.", color: "text-amber" },
  { time: "15h", text: "La cheffe cuisine ce qui a été commandé.", color: "text-flame" },
  { time: "18h–20h", text: "La box arrive chaude, dans ton créneau.", color: "text-red" },
];

// Indice 2 : réservé aux commandes payées. Indice 3 : publié le samedi.
const clueInfo = [
  { badge: "Publié", when: "Disponible", price: "Gratuit", color: "bg-flame text-night" },
  { badge: "Après paiement", when: "Après ta commande", price: "Avec ta box", color: "" },
  { badge: "Samedi", when: "Samedi à 12h", price: "Gratuit", color: "bg-amber text-night" },
];

const title = "font-display text-3xl leading-tight sm:text-[2.6rem]";
const navLink = "inline-flex min-h-11 items-center font-display text-[15px] uppercase hover:text-amber";
const section = "w-full px-6 md:px-10";
const heroTitle = "font-display text-[clamp(2.4rem,5.4vw,6.5rem)] leading-[1.08]";
const eyebrow = "text-[13px] font-extrabold uppercase";

function Header({ hasWeek }: { hasWeek: boolean }) {
  return (
    <header className="flex items-center justify-between gap-4 px-5 py-4 md:px-8 md:py-6">
      <p className="font-display text-[22px] leading-none whitespace-nowrap">
        La box
        <br />
        <span className="text-flame">du lundi</span>
      </p>
      <nav aria-label="Sections" className="hidden gap-7 md:flex">
        <a href="#cheffe" className={navLink}>
          La cheffe
        </a>
        {hasWeek && (
          <a href="#semaine" className={navLink}>
            La semaine
          </a>
        )}
        <a href="#lundi" className={navLink}>
          Ton lundi
        </a>
      </nav>
      <Link href="/commander" className="inline-flex min-h-11 items-center rounded-full bg-cream px-5 text-sm font-extrabold text-night hover:bg-amber">
        Commander
      </Link>
    </header>
  );
}

function Glow() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute -top-1/3 -left-1/4 size-[45rem] animate-drift bg-radial from-crimson/40 to-transparent to-70%" />
      <div className="absolute -right-1/4 -bottom-1/3 size-[40rem] animate-drift bg-radial from-flame/30 to-transparent to-70% [animation-delay:-7s]" />
      <div className="absolute top-1/2 left-1/2 -mt-[45rem] -ml-[45rem] size-[90rem] md:left-3/4">
        <div className="rays size-full animate-rays" />
      </div>
    </div>
  );
}

type CardProps = {
  badge: string;
  name: string;
  when: string;
  price: string;
  tone: string;
  children: React.ReactNode;
};

function WeekCard({ badge, name, when, price, tone, children }: CardProps) {
  return (
    <li className="flex flex-col gap-1 text-center">
      <div className={`relative mb-3.5 flex aspect-square items-center justify-center overflow-hidden rounded-[20px] ${tone}`}>
        <span className="absolute top-3 left-3 z-10 rounded-full bg-cream px-3 py-1 text-[11px] font-extrabold text-night uppercase">
          {badge}
        </span>
        {children}
      </div>
      <h3 className="font-display text-lg">{name}</h3>
      <p className="text-xs font-bold text-ash uppercase">{when}</p>
      <p className="text-sm font-extrabold">{price}</p>
    </li>
  );
}

function ThisWeek({ clues }: { clues: (string | null)[] }) {
  return (
    <section id="semaine" aria-labelledby="semaine-titre" className={`${section} pt-16`}>
      <h2 id="semaine-titre" className={`${title} text-center`}>
        Cette semaine
      </h2>
      <ul className="mt-8 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
        <WeekCard badge="Nouveau" name="La box mystère" when="Un plat, chaud, chez toi" price={formatPrice(box.priceXof)} tone="bg-panel">
          <div className="relative size-full">
            <img src="/3d/box.webp" alt="" width={900} height={900} loading="lazy" className="absolute inset-0 size-full -translate-y-[7%] scale-[1.15]" />
            <img src="/3d/lid.webp" alt="La box fermée" width={900} height={900} loading="lazy" className="absolute inset-0 size-full -translate-y-[7%] scale-[1.15]" />
          </div>
          <Link href="/commander" className="absolute inset-x-0 bottom-0 z-10 bg-crimson p-4 text-sm font-extrabold uppercase hover:bg-garnet">
            Réserve ta box
          </Link>
        </WeekCard>
        {clues.map((clue, i) => {
          const info = clueInfo[i];
          return (
            <WeekCard
              key={i}
              badge={info.badge}
              name={`Indice ${i + 1}`}
              when={info.when}
              price={info.price}
              tone={clue ? info.color : "bg-panel"}
            >
              {clue ? (
                <p className="p-7 text-2xl leading-snug font-extrabold">« {clue} »</p>
              ) : (
                <img src="/3d/question.webp" alt="Indice pas encore dévoilé" width={900} height={900} loading="lazy" className="w-3/4 animate-float" />
              )}
            </WeekCard>
          );
        })}
      </ul>
    </section>
  );
}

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

export default async function Home() {
  const now = new Date();
  const week = await openWeek(now);
  const delivery = formatDay(week ? new Date(`${week.deliveryDate}T12:00:00Z`) : nextCutoff(now));
  const allergens = week?.allergens
    .map((id) => ALLERGIES.find((a) => a.id === id)?.label.toLowerCase() ?? id)
    .join(", ");

  return (
    <div className="overflow-x-clip">

      <div className={`${section} pt-5 md:pt-6`}>
        <HeroSlider
          header={<Header hasWeek={Boolean(week)} />}
          slides={[
            {
              tone: "bg-panel",
              background: <Glow />,
              content: (
                <div className="grid w-full grid-cols-1 items-center gap-2 p-3 sm:p-5 md:grid-cols-2">
                  <div className="relative z-10 flex min-w-0 flex-col items-center gap-4 pb-4 text-center md:py-4">
                    <p className={eyebrow}>La box du {delivery}</p>
                    <h1 className={heroTitle}>
                      Lundi soir.
                      <br />
                      Tu ouvres.
                      <br />
                      <span className="text-flame">Tu devines.</span>
                    </h1>
                    <OrderLink>Réserve ta box</OrderLink>
                    <p className="text-sm font-extrabold">{formatPrice(box.priceXof)}, livraison comprise</p>
                    {week && <Countdown closesAt={week.closesAt.getTime()} now={now.getTime()} />}
                  </div>
                  <div className="order-first min-w-0 md:order-none">
                    <Marmite />
                  </div>
                </div>
              ),
            },
            {
              tone: "bg-panel",
              content: (
                <div className="grid w-full items-center gap-6 px-5 pb-5 md:grid-cols-2 md:px-8 md:pb-0">
                  <div className="flex flex-col items-center gap-5 self-center py-10 text-center">
                    <p className={eyebrow}>Aux fourneaux</p>
                    <h2 className={heroTitle}>
                      Elle décide.
                      <br />
                      Tu découvres.
                    </h2>
                    <OrderLink>Réserve ta box</OrderLink>
                  </div>
                  <img src="/chef.webp" alt="La cheffe en cuisine, une assiette dans chaque main" width={612} height={408} loading="lazy" className="mx-auto h-auto w-full max-w-[38rem] rounded-[28px]" />
                </div>
              ),
            },
          ]}
        />
      </div>

      <main>
        <section id="cheffe" aria-labelledby="cheffe-titre" className={`${section} pt-10`}>
          <div className="grid overflow-hidden rounded-[36px] bg-panel md:grid-cols-2">
            <div className="relative aspect-[3/2] md:aspect-auto md:min-h-[28rem]">
              <img src="/chef.webp" alt="" width={612} height={408} loading="lazy" className="absolute inset-0 size-full object-cover" />
            </div>
            <div className="flex flex-col items-start justify-center gap-4 px-9 py-10">
              <p className={`${eyebrow} text-amber`}>La cheffe</p>
              <h2 id="cheffe-titre" className={title}>
                {box.chef}
              </h2>
              <p className="max-w-md leading-relaxed text-ash">
                Chaque semaine, elle choisit un seul plat et met toute son attention dedans. Toi, tu
                ne le découvres qu’en ouvrant ta box.
              </p>
            </div>
          </div>
        </section>

        <section id="a-propos" aria-labelledby="a-propos-titre" className={`${section} pt-16`}>
          <div className="grid items-center gap-8 md:grid-cols-[3fr_2fr]">
            <div className="flex flex-col items-start gap-4 md:px-9">
              <p className={`${eyebrow} text-amber`}>À propos</p>
              <h2 id="a-propos-titre" className={title}>
                C’est quoi, la box ?
              </h2>
              <p className="max-w-xl text-lg leading-relaxed text-ash">
                Un seul plat par semaine, et personne ne te dit lequel. Tu commandes avant lundi
                12h30, la cheffe cuisine, et ta box arrive chaude chez toi entre 18h et 20h, à{" "}
                {box.city}. Il y en a {box.weeklyStock}, pas une de plus.
              </p>
            </div>
            <img src="/3d/question.webp" alt="" width={900} height={900} loading="lazy" className="mx-auto h-auto w-2/3 max-w-[20rem] animate-float md:w-full" />
          </div>
        </section>

        {week && <ThisWeek clues={week.clues} />}

        <section aria-label="À savoir" className={`${section} grid gap-6 pt-16 md:grid-cols-2`}>
          <figure className="flex flex-col justify-center gap-4 rounded-[36px] bg-crimson px-7 py-12 text-center">
            <blockquote className="font-display text-3xl leading-tight">
              « Je ne te dis rien. Goûte d’abord. »
            </blockquote>
            <figcaption className="text-sm font-extrabold">La cheffe</figcaption>
          </figure>
          <div className="flex flex-col justify-center gap-4 rounded-[36px] bg-garnet px-7 py-12 text-center">
            <p className={eyebrow}>Le menu est secret, pas les allergènes</p>
            <p className="font-display text-3xl leading-tight first-letter:uppercase">
              {week ? allergens || "Aucun déclaré" : "Indiqués avant paiement"}
            </p>
            {week && <p className="text-sm font-bold">Dans la box de cette semaine</p>}
          </div>
        </section>

        <section id="lundi" aria-labelledby="lundi-titre" className={`${section} py-16`}>
          <h2 id="lundi-titre" className={`${title} text-center`}>
            Ton lundi
          </h2>
          <ol className="mt-8 grid gap-6 text-center md:grid-cols-3">
            {monday.map((step) => (
              <li key={step.time} className="rounded-[28px] bg-panel px-6 py-8">
                <p className={`font-display text-4xl ${step.color}`}>{step.time}</p>
                <p className="mt-3 leading-relaxed text-ash">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className={`${section} border-t border-hairline py-8 text-sm text-ash`}>
        {box.name} · {box.city}
      </footer>
    </div>
  );
}
