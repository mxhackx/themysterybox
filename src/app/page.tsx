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
  { time: "12h30", text: "Les commandes ferment.", color: "text-amber" },
  { time: "15h", text: "La cheffe cuisine ce qui a été commandé.", color: "text-flame" },
  { time: "18h–20h", text: "La box arrive chaude, dans ton créneau.", color: "text-red" },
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
const card = "flex flex-col items-center gap-4 rounded-[36px] px-5 pt-5 pb-9 text-center md:px-7 md:pt-7";
const cardVisual = "mb-2 h-64 w-full lg:h-80 2xl:h-[28rem]";
const cardText = "max-w-md text-lg leading-relaxed font-medium text-balance";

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
        <Link href="/commander" className="btn min-h-11 max-[379px]:hidden">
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

/** Dernier panneau : les indices de la semaine, puis le déroulé du lundi. */
function WeekPanel({ clues }: { clues: (string | null)[] | null }) {
  return (
    <section className={`${section} pt-16 pb-3`}>
      <div className="relative overflow-hidden rounded-[36px] bg-linear-to-b from-panel via-wine to-crimson">
        {/* Objets flottants, sur les côtés quand il y a la place. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block">
          <div className="absolute top-16 -left-16 size-80 -rotate-12 xl:left-0 xl:size-96">
            <div className="relative size-full animate-float">
              <img src="/3d/box.webp" alt="" width={900} height={900} loading="lazy" className="absolute inset-0 size-full" />
              <img src="/3d/lid.webp" alt="" width={900} height={900} loading="lazy" className="absolute inset-0 size-full -translate-x-[6%] -translate-y-[18%] -rotate-12" />
            </div>
          </div>
          <div className="absolute top-24 -right-8 size-64 rotate-12 xl:right-8 xl:size-80">
            <img src="/3d/question.webp" alt="" width={900} height={900} loading="lazy" className="size-full animate-float [animation-delay:-3s]" />
          </div>
        </div>

        <div className="relative flex flex-col items-center gap-10 px-5 py-12 text-center md:px-12 md:py-16">
          {clues && (
            <div id="semaine" className="flex flex-col items-center gap-7">
              <h2 className="max-w-3xl font-display text-[clamp(1.8rem,4.2vw,4rem)] leading-[1.12] text-balance">
                <span className="text-flame">Cette semaine</span>
                <br />«&nbsp;{clues[0] ?? clueInfo[0].locked}&nbsp;»
              </h2>
              <ul className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
                {clues.slice(1).map((clue, i) => (
                  <li
                    key={i}
                    className={`flex max-w-72 items-center gap-3 rounded-[22px] py-3 pr-5 pl-3 text-left ${
                      clue ? clueInfo[i + 1].color : "border-2 border-dashed border-cream/30 bg-night/40"
                    }`}
                  >
                    {!clue && <img src="/3d/question.webp" alt="" width={900} height={900} loading="lazy" className="size-14 shrink-0" />}
                    <div className={clue ? "pl-2" : ""}>
                      <h3 className="font-display text-base">Indice {i + 2}</h3>
                      <p className="text-sm font-bold">{clue ? `«\u00a0${clue}\u00a0»` : clueInfo[i + 1].locked}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex flex-col items-center gap-4">
                <OrderLink>Réserve ta box</OrderLink>
                <p className="text-sm font-extrabold">{formatPrice(box.priceXof)}, livraison comprise</p>
              </div>
            </div>
          )}

          <div id="lundi" className="w-full max-w-4xl rounded-[28px] bg-night/70 px-6 py-8">
            <h2 className={`${eyebrow} text-amber`}>Ton lundi</h2>
            <ol className="mt-6 grid gap-7 md:grid-cols-3">
              {monday.map((step) => (
                <li key={step.time}>
                  <p className={`font-display text-4xl leading-none ${step.color}`}>{step.time}</p>
                  <p className="mx-auto mt-2 max-w-60 leading-relaxed text-ash">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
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
        {/* Deux cartes côte à côte : la cheffe en rouge, la box en orange. */}
        <div className={`${section} grid gap-5 pt-16 md:grid-cols-2`}>
          <section id="cheffe" aria-labelledby="cheffe-titre" className={`${card} bg-linear-to-b from-garnet to-crimson`}>
            <div className={`${cardVisual} overflow-hidden rounded-[24px]`}>
              <img src="/chef.webp" alt="" width={612} height={408} loading="lazy" className="size-full object-cover" />
            </div>
            <p className={eyebrow}>La cheffe</p>
            <h2 id="cheffe-titre" className={title}>
              {box.chef}
            </h2>
            <p className={cardText}>
              Chaque semaine, elle choisit un seul plat et met toute son attention dedans. Toi, tu ne
              le découvres qu’en ouvrant ta box.
            </p>
            <a href={week ? "#semaine" : "#lundi"} className="btn mt-auto min-h-13">
              {week ? "Voir les indices" : "Voir le déroulé"}
            </a>
          </section>

          <section id="a-propos" aria-labelledby="a-propos-titre" className={`${card} bg-linear-to-b from-amber to-flame text-night`}>
            <div className={`${cardVisual} flex items-center justify-center`}>
              <img src="/3d/question.webp" alt="" width={900} height={900} loading="lazy" className="h-[104%] w-auto animate-float" />
            </div>
            <p className={eyebrow}>À propos</p>
            <h2 id="a-propos-titre" className={title}>
              C’est quoi, la box ?
            </h2>
            <p className={cardText}>
              Un seul plat par semaine, et personne ne te dit lequel. Tu commandes avant lundi 12h30,
              la cheffe cuisine, et ta box arrive chaude entre 18h et 20h, à {box.city}. Il y en a{" "}
              {box.weeklyStock}, pas une de plus.
            </p>
            <Link href="/commander" className="btn mt-auto min-h-13 bg-night text-cream">
              Réserve ta box
            </Link>
          </section>
        </div>

        <WeekPanel clues={week?.clues ?? null} />
      </main>

      <footer className={`${section} pb-5`}>
        <div className="flex flex-col items-center justify-between gap-2 rounded-[28px] bg-panel px-7 py-4 text-sm font-bold sm:flex-row sm:rounded-full">
          <Link href="/compte" className="inline-flex min-h-11 items-center underline underline-offset-4">
            Mon compte
          </Link>
          <p className="text-ash">
            © {now.getFullYear()} {box.name} · {box.city}
          </p>
          <Link href="/commander" className="inline-flex min-h-11 items-center underline underline-offset-4">
            Commander
          </Link>
        </div>
      </footer>
    </div>
  );
}
