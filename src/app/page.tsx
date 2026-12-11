import type { Metadata } from "next";
/* eslint-disable @next/next/no-img-element -- voir Marmite */
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { ChatBubble } from "@/components/ChatBubble";
import { Footer } from "@/components/Footer";
import { ProductData } from "@/components/ProductData";
import { Countdown } from "@/components/Countdown";
import { HeroSlider } from "@/components/HeroSlider";
import { Marmite } from "@/components/Marmite";
import { OrderLink } from "@/components/OrderLink";
import { PastDishes } from "@/components/PastDishes";
import { box } from "@/config/box";
import { chefPhotoUrl, defaultChef, getChef, type Chef } from "@/lib/chef";
import { getMyClues, type Account, type MyClues } from "@/lib/accounts";
import { getDb } from "@/lib/db";
import { dishPhotoUrl, listPastDishes } from "@/lib/dishes";
import { formatDay, formatPrice } from "@/lib/format";
import { getLlm } from "@/lib/llm";
import { getOpenWeek, getTimetable } from "@/lib/orders";
import { defaultTimetable, describeTimetable } from "@/lib/schedule";
import { currentAccount } from "@/lib/session";

type Words = ReturnType<typeof describeTimetable>;

const deliveryDay = (t: Words) => [
  { time: t.closesSameDay ? t.closingTime : t.closing, text: "Les commandes ferment.", color: "text-amber" },
  { time: t.cooking, text: "Le chef cuisine ce qui a été commandé.", color: "text-flame" },
  { time: `${t.from}–${t.to}`, text: "La box arrive chaude, dans ton créneau.", color: "text-red" },
];

// Indices 2 et 3 : réservés aux commandes payées.
const clueInfo = [
  { locked: "Il arrive bientôt.", color: "bg-flame text-night" },
  { locked: "Il s’ouvre quand ta commande est payée.", color: "" },
  { locked: "30 min avant ta livraison, quand ta commande est payée.", color: "bg-amber text-night" },
];

const navLink = "inline-flex min-h-11 items-center text-sm font-extrabold hover:text-amber";
const section = "w-full px-6 md:px-10";
const heroTitle = "font-display text-[clamp(2.4rem,5.4vw,6.5rem)] leading-[1.08]";
const eyebrow = "text-[13px] font-extrabold uppercase";

function Header({ hasWeek, account, weekday }: { hasWeek: boolean; account: Account | null; weekday: string }) {
  return (
    <header className="flex items-center justify-between gap-3 px-5 py-4 md:px-8 md:py-6">
      <p className="font-display text-[22px] leading-none whitespace-nowrap">
        La box
        <br />
        <span className="text-flame">du lundi</span>
      </p>
      <nav aria-label="Sections" className="hidden gap-7 md:flex">
        <a href="#chef" className={navLink}>
          Le chef
        </a>
        {hasWeek && (
          <a href="#semaine" className={navLink}>
            La semaine
          </a>
        )}
        <a href="#lundi" className={navLink}>
          Ton {weekday}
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
        <Link href="/commander" className="btn min-h-11 border-cream max-[379px]:hidden">
          Commander
        </Link>
      </div>
    </header>
  );
}

function Glow() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute -top-1/3 -left-1/4 size-[45rem] animate-drift bg-radial from-pink-400/30 to-transparent to-70%" />
      <div className="absolute -right-1/4 -bottom-1/3 size-[40rem] animate-drift bg-radial from-blue-400/25 to-transparent to-70% [animation-delay:-7s]" />
    </div>
  );
}

type PanelProps = {
  /** Indices publics de la semaine ouverte. */
  open: (string | null)[] | null;
  /** Box payée par le client connecté : ses indices remplacent les publics. */
  mine: MyClues | null;
  price: number;
  words: Words;
};

/** Dernier panneau : les indices de la semaine, puis le déroulé du jour de livraison. */
function WeekPanel({ open, mine, price, words }: PanelProps) {
  const clues = mine?.clues ?? open;
  // Pour qui a payé, un indice absent n'est plus « à débloquer ».
  const locked = mine
    ? [clueInfo[0].locked, "Pas encore publié.", `Rendez-vous à ${mine.clue3Time}.`]
    : clueInfo.map((info) => info.locked);
  return (
    <section className={`${section} pt-16 pb-6 md:pb-10`}>
      <div className="relative overflow-hidden rounded-[36px] border border-hairline bg-linear-to-br from-sky-50 via-violet-50 to-rose-50">
        {/* Objets flottants, sur les côtés quand il y a la place. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block">
          <div className="absolute top-16 -left-16 size-72 -rotate-12 xl:-left-6 xl:size-80">
            <div className="relative size-full animate-float">
              <img src="/3d/box.webp" alt="" width={900} height={900} loading="lazy" className="absolute inset-0 size-full" />
              <img src="/3d/lid.webp" alt="" width={900} height={900} loading="lazy" className="absolute inset-0 size-full -translate-x-[6%] -translate-y-[18%] -rotate-12" />
            </div>
          </div>
          <span className="absolute top-20 right-4 font-display text-[15rem] leading-none text-violet xl:right-16 xl:text-[20rem]">
            ?
          </span>
        </div>

        <div className="relative flex flex-col items-center gap-10 px-5 py-12 text-center md:px-12 md:py-16">
          {clues && (
            <div id="semaine" className="flex flex-col items-center gap-7">
              <h2 className="max-w-3xl font-display text-[clamp(1.8rem,4.2vw,4rem)] leading-[1.12] text-balance">
                <span className="text-flame">
                  {mine ? `Ta box de ${formatDay(new Date(`${mine.day}T12:00:00Z`))}` : "Cette semaine"}
                </span>
                <br />«&nbsp;{clues[0] ?? locked[0]}&nbsp;»
              </h2>
              <ul className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
                {clues.slice(1).map((clue, i) => (
                  <li
                    key={i}
                    className={`flex max-w-72 items-center gap-3 rounded-[22px] py-3 pr-5 pl-3 text-left ${
                      clue ? clueInfo[i + 1].color : "border-2 border-dashed border-cream/30 bg-night/40"
                    }`}
                  >
                    {!clue && (
                      <span aria-hidden="true" className="w-12 shrink-0 text-center font-display text-5xl leading-none">
                        ?
                      </span>
                    )}
                    <div className={clue ? "pl-2" : ""}>
                      <h3 className="text-base font-extrabold">Indice {i + 2}</h3>
                      <p className="text-sm font-bold">{clue ? `«\u00a0${clue}\u00a0»` : locked[i + 1]}</p>
                    </div>
                  </li>
                ))}
              </ul>
              {open && (
                <div className="flex flex-col items-center gap-4">
                  <OrderLink>{mine ? "Réserve une autre box" : "Réserve ta box"}</OrderLink>
                  <p className="text-sm font-extrabold">{formatPrice(price)}, livraison comprise</p>
                </div>
              )}
            </div>
          )}

          <div id="lundi" className="w-full max-w-4xl rounded-[28px] bg-night/70 px-6 py-8">
            <h2 className={`${eyebrow} text-amber`}>Ton {words.weekday}</h2>
            <ol className="mt-6 grid gap-7 md:grid-cols-3">
              {deliveryDay(words).map((step) => (
                <li key={step.time}>
                  <p className={`text-4xl leading-none font-extrabold ${step.color}`}>{step.time}</p>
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

async function timetable(now: Date) {
  const db = getDb();
  try {
    return (db && (await getTimetable(db, now))) ?? defaultTimetable(now);
  } catch (error) {
    console.error("Lecture des horaires impossible", error);
    return defaultTimetable(now);
  }
}

async function pastDishes(now: Date) {
  const db = getDb();
  if (!db) return [];
  try {
    return await listPastDishes(db, now);
  } catch (error) {
    console.error("Lecture des anciens plats impossible", error);
    return [];
  }
}

async function myClues(account: Account | null, now: Date) {
  const db = getDb();
  if (!db || !account) return null;
  try {
    return await getMyClues(db, account.id, now);
  } catch (error) {
    console.error("Lecture des indices du client impossible", error);
    return null;
  }
}

async function currentChef(): Promise<Chef> {
  const db = getDb();
  if (!db) return defaultChef;
  try {
    return await getChef(db);
  } catch (error) {
    console.error("Lecture du chef impossible", error);
    return defaultChef;
  }
}

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const now = new Date();
  const week = await openWeek(now);
  const account = await currentAccount();
  const price = week?.price ?? box.priceXof;
  const stock = week?.stock ?? box.weeklyStock;
  const chef = await currentChef();
  const words = describeTimetable(await timetable(now));
  const dishes = await pastDishes(now);
  const mine = await myClues(account, now);

  return (
    <div className="overflow-x-clip">
      <ProductData price={price} week={week} />

      <div className={`${section} pt-5 md:pt-6`}>
        <HeroSlider
          header={<Header hasWeek={Boolean(week ?? mine)} account={account} weekday={words.weekday} />}
          slides={[
            {
              tone: "bg-linear-to-br from-rose-50 via-white to-violet-100",
              background: <Glow />,
              content: (
                <div className="grid w-full grid-cols-1 items-center gap-2 p-3 sm:p-5 md:grid-cols-2">
                  <div className="relative z-10 flex min-w-0 flex-col items-center gap-4 pb-4 text-center md:py-4">
                    <h1 className={heroTitle}>
                      {words.Weekday} {words.moment}.
                      <br />
                      Tu ouvres.
                      <br />
                      <span className="text-flame">Tu devines.</span>
                    </h1>
                    <OrderLink>Réserve ta box</OrderLink>
                    <p className="text-sm font-extrabold">{formatPrice(price)}, livraison comprise</p>
                    {week && <Countdown closesAt={week.closesAt.getTime()} now={now.getTime()} />}
                  </div>
                  <div className="order-first min-w-0 md:order-none">
                    <Marmite />
                  </div>
                </div>
              ),
            },
            {
              tone: "bg-linear-to-br from-rose-50 via-white to-violet-100",
              content: (
                <div className="grid w-full items-center gap-4 px-7 py-10 md:grid-cols-[1.7fr_1fr] md:px-14 md:py-8 xl:px-20 2xl:px-28 2xl:py-20">
                  <div className="flex min-w-0 flex-col items-center gap-6 text-center md:text-left">
                    <h2 className={`${eyebrow} text-amber md:self-start`}>Le principe</h2>
                    <p className="text-[1.35rem] leading-snug font-extrabold text-balance md:text-[1.75rem] 2xl:text-4xl 2xl:leading-snug">
                      Chaque semaine, un chef de {box.city} prépare un seul plat,{" "}
                      <span className="text-flame">et personne ne sait lequel.</span> Tu réserves ta box avant{" "}
                      {words.closing}. Des indices te mettent sur la piste. Le {words.weekday}, entre {words.from} et {words.to}, elle arrive
                      chaude chez toi. <span className="text-flame">Tu ouvres, tu goûtes, tu devines.</span> Il y
                      en a {stock}, pas une de plus.
                    </p>
                    <OrderLink>Réserve ta box</OrderLink>
                  </div>
                  <span
                    aria-hidden="true"
                    className="order-first text-center font-display text-[9rem] leading-none text-flame md:order-none md:text-[16rem] xl:text-[24rem]"
                  >
                    ?
                  </span>
                </div>
              ),
            },
          ]}
        />
      </div>

      <main>
        <section id="chef" aria-labelledby="chef-titre" className={`${section} pt-16`}>
          <div className="grid overflow-hidden rounded-[36px] border border-hairline bg-linear-to-br from-violet-50 to-rose-50 md:grid-cols-2">
            <div className="relative aspect-[4/5] md:aspect-auto md:min-h-[36rem]">
              <img src={chefPhotoUrl(chef)} alt="" width={900} height={1350} loading="lazy" className="absolute inset-0 size-full object-cover object-[50%_20%]" />
            </div>
            <div className="flex flex-col items-center justify-center gap-5 px-6 py-10 text-center md:items-start md:px-12 md:text-left xl:px-20">
              <p className={`${eyebrow} text-amber`}>Le chef</p>
              <h2 id="chef-titre" className="font-display text-[clamp(2.6rem,5vw,4.5rem)] leading-[1.05]">
                {chef.name}
              </h2>
              <p className="max-w-xl text-lg leading-relaxed font-medium whitespace-pre-line break-words">
                {chef.presentation ||
                  `Un seul plat par semaine, et personne ne te dit lequel. Tu commandes avant ${words.closing}, il cuisine, et ta box arrive chaude entre ${words.from} et ${words.to}, à ${box.city}. Il y en a ${stock}, pas une de plus.`}
              </p>
            </div>
          </div>
        </section>

        {dishes.length > 0 && (
          <section aria-labelledby="avant-titre" className={`${section} pt-16`}>
            <p className={`${eyebrow} text-amber`}>Déjà servis</p>
            <h2 id="avant-titre" className="mt-2 mb-6 font-display text-[clamp(1.8rem,3.5vw,3rem)] leading-[1.12]">
              Les box d’avant
            </h2>
            <PastDishes
              dishes={dishes.map((past) => ({
                id: past.id,
                day: formatDay(new Date(`${past.day}T12:00:00Z`)),
                dish: past.dish,
                clue: past.clue,
                photo: past.photoVersion === null ? null : dishPhotoUrl(past.id, past.photoVersion),
              }))}
            />
          </section>
        )}

        <WeekPanel open={week?.clues ?? null} mine={mine} price={price} words={words} />
      </main>
      {/* Marge basse sur mobile : la bulle du chat ne couvre pas les liens. */}
      <Footer className="pt-10 pb-24 md:pb-6" />
      {getDb() && getLlm() && <ChatBubble />}
    </div>
  );
}
