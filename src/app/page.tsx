/* eslint-disable @next/next/no-img-element -- voir Marmite */
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Countdown } from "@/components/Countdown";
import { HeroSlider } from "@/components/HeroSlider";
import { Marmite } from "@/components/Marmite";
import { OrderLink } from "@/components/OrderLink";
import { box } from "@/config/box";
import type { Account } from "@/lib/accounts";
import { getDb } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { getOpenWeek } from "@/lib/orders";
import { nextCutoff } from "@/lib/schedule";
import { currentAccount } from "@/lib/session";

const monday = [
  { time: "12h30", text: "Les commandes ferment.", color: "text-amber", dot: "bg-amber" },
  { time: "15h", text: "La cheffe cuisine ce qui a été commandé.", color: "text-flame", dot: "bg-flame" },
  { time: "18h–20h", text: "La box arrive chaude, dans ton créneau.", color: "text-red", dot: "bg-red" },
];

// Indice 2 : réservé aux commandes payées. Indice 3 : publié le samedi.
const clueInfo = [
  { locked: "Il arrive bientôt.", color: "bg-flame text-night" },
  { locked: "Il s’ouvre quand ta commande est payée.", color: "" },
  { locked: "Rendez-vous samedi à 12h.", color: "bg-amber text-night" },
];

const title = "font-display text-3xl leading-tight sm:text-[2.6rem]";
const navLink = "inline-flex min-h-11 items-center font-display text-[15px] uppercase hover:text-amber";
const section = "w-full px-6 md:px-10";
const heroTitle = "font-display text-[clamp(2.4rem,5.4vw,6.5rem)] leading-[1.08]";
const eyebrow = "text-[13px] font-extrabold uppercase";

function Header({ hasWeek, account }: { hasWeek: boolean; account: Account | null }) {
  return (
    <header className="flex items-center justify-between gap-3 px-5 py-4 md:px-8 md:py-6">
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
      <div className="flex items-center gap-2 md:gap-4">
        <Link href="/compte" className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 text-sm font-extrabold hover:text-amber">
          <Avatar hasPhoto={account?.hasPhoto ?? false} className="size-9" />
          <span className="sr-only md:not-sr-only md:max-w-32 md:truncate">
            {account ? account.firstName : "Mon compte"}
          </span>
        </Link>
        {/* Sur les très petits écrans, le bouton du hero suffit. */}
        <Link href="/commander" className="inline-flex min-h-11 items-center rounded-full bg-cream px-5 text-sm font-extrabold text-night hover:bg-amber max-[379px]:hidden">
          Commander
        </Link>
      </div>
    </header>
  );
}

function Glow() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute -top-1/3 -left-1/4 size-[45rem] animate-drift bg-radial from-crimson/40 to-transparent to-70%" />
      <div className="absolute -right-1/4 -bottom-1/3 size-[40rem] animate-drift bg-radial from-flame/30 to-transparent to-70% [animation-delay:-7s]" />
    </div>
  );
}

function ThisWeek({ clues }: { clues: (string | null)[] }) {
  return (
    <section id="semaine" aria-labelledby="semaine-titre" className={`${section} pt-16`}>
      <div className="flex flex-col gap-8 px-3 md:px-16 xl:px-28">
        <div className="flex flex-col gap-4">
          <p className={`${eyebrow} text-amber`}>Cette semaine</p>
          <h2 id="semaine-titre" className={title}>
            Trois indices, pas un de plus.
          </h2>
        </div>

        {/* Un indice publié prend plus de place qu'un indice encore fermé. */}
        <ol className="flex flex-col gap-4 lg:flex-row">
          {clues.map((clue, i) => (
            <li
              key={i}
              className={`flex min-h-60 flex-col justify-between gap-6 rounded-[28px] p-7 ${
                clue ? `lg:flex-[2] ${clueInfo[i].color}` : "border-2 border-dashed border-cream/15 lg:flex-1"
              }`}
            >
              <h3 className="font-display text-lg">Indice {i + 1}</h3>
              {clue ? (
                <p className="text-2xl leading-snug font-extrabold lg:text-3xl">«&nbsp;{clue}&nbsp;»</p>
              ) : (
                <div className="flex flex-col items-start gap-3">
                  <img src="/3d/question.webp" alt="" width={900} height={900} loading="lazy" className="-ml-5 size-24 animate-float" />
                  <p className="font-bold text-ash">{clueInfo[i].locked}</p>
                </div>
              )}
            </li>
          ))}
        </ol>

        <div className="flex flex-col items-center gap-4 pt-2">
          <OrderLink>Réserve ta box</OrderLink>
          <p className="text-sm font-extrabold">{formatPrice(box.priceXof)}, livraison comprise</p>
        </div>
      </div>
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
  const account = await currentAccount();

  return (
    <div className="overflow-x-clip">

      <div className={`${section} pt-5 md:pt-6`}>
        <HeroSlider
          header={<Header hasWeek={Boolean(week)} account={account} />}
          slides={[
            {
              tone: "bg-panel",
              background: <Glow />,
              content: (
                <div className="grid w-full grid-cols-1 items-center gap-2 p-3 sm:p-5 md:grid-cols-2">
                  <div className="relative z-10 flex min-w-0 flex-col items-center gap-4 pb-4 text-center md:py-4">
                    <h1 className={heroTitle}>
                      Lundi soir.
                      <br />
                      Tu ouvres.
                      <br />
                      <span className="text-flame">Tu devines.</span>
                    </h1>
                    <OrderLink>Réserve ta box</OrderLink>
                    <p className="text-sm font-extrabold">{formatPrice(box.priceXof)}, livraison comprise</p>
                    <Countdown closesAt={(week?.closesAt ?? nextCutoff(now)).getTime()} now={now.getTime()} />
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
        <section id="cheffe" aria-labelledby="cheffe-titre" className={`${section} pt-16`}>
          <div className="flex flex-col items-center gap-8 px-3 md:flex-row md:gap-16 md:px-16 xl:px-28">
            <div className="relative w-full max-w-[36rem] shrink-0 overflow-hidden rounded-[28px] md:w-1/2">
              <img src="/chef.webp" alt="" width={612} height={408} loading="lazy" className="h-auto w-full saturate-[0.9]" />
              {/* Fondu léger : le bas de la photo rejoint le noir de la page. */}
              <div className="absolute inset-0 bg-linear-to-t from-night/70 to-transparent to-40%" />
            </div>
            <div className="flex max-w-xl flex-col items-start gap-4">
              <p className={`${eyebrow} text-amber`}>La cheffe</p>
              <h2 id="cheffe-titre" className={title}>
                {box.chef}
              </h2>
              <p className="text-lg leading-relaxed text-ash">
                Chaque semaine, elle choisit un seul plat et met toute son attention dedans. Toi, tu
                ne le découvres qu’en ouvrant ta box.
              </p>
            </div>
          </div>
        </section>

        <section id="a-propos" aria-labelledby="a-propos-titre" className={`${section} pt-16`}>
          <div className="flex flex-col items-center justify-between gap-8 px-3 py-6 md:flex-row md:gap-16 md:px-16 md:py-10 xl:px-28">
            <div className="flex max-w-xl flex-col items-start gap-4">
              <p className={`${eyebrow} text-amber`}>À propos</p>
              <h2 id="a-propos-titre" className={title}>
                C’est quoi, la box ?
              </h2>
              <p className="text-lg leading-relaxed text-ash">
                Un seul plat par semaine, et personne ne te dit lequel. Tu commandes avant lundi
                12h30, la cheffe cuisine, et ta box arrive chaude chez toi entre 18h et 20h, à{" "}
                {box.city}. Il y en a {box.weeklyStock}, pas une de plus.
              </p>
            </div>
            <img src="/3d/question.webp" alt="" width={900} height={900} loading="lazy" className="h-auto w-40 shrink-0 animate-float md:w-64" />
          </div>
        </section>

        {week && <ThisWeek clues={week.clues} />}

        <section id="lundi" aria-labelledby="lundi-titre" className={`${section} py-16`}>
          <div className="flex flex-col gap-10 px-3 md:px-16 xl:px-28">
            <div className="flex flex-col gap-4">
              <p className={`${eyebrow} text-amber`}>Ton lundi</p>
              <h2 id="lundi-titre" className={title}>
                De la commande à l’assiette.
              </h2>
            </div>
            {/* Frise : verticale sur téléphone, horizontale au-delà. */}
            <ol className="flex flex-col md:flex-row">
              {monday.map((step) => (
                <li key={step.time} className="relative border-l-2 border-cream/15 pb-9 pl-7 last:border-transparent last:pb-0 md:flex-1 md:border-t-2 md:border-l-0 md:pt-8 md:pr-8 md:pb-0 md:pl-0 md:last:border-cream/15">
                  <span aria-hidden="true" className={`absolute top-1 -left-[9px] size-4 rounded-full md:-top-[9px] md:left-0 ${step.dot}`} />
                  <p className={`font-display text-4xl leading-none lg:text-5xl ${step.color}`}>{step.time}</p>
                  <p className="mt-3 max-w-xs text-lg leading-relaxed text-ash">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className={`${section} border-t border-hairline py-8 text-sm text-ash`}>
        {box.name} · {box.city}
      </footer>
    </div>
  );
}
