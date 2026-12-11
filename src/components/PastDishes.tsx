/* eslint-disable @next/next/no-img-element -- voir Marmite */
"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

export type PastDishCard = { id: number; day: string; dish: string; clue: string | null; photo: string | null };

const PAUSE_MS = 200; // arrêt sur chaque plat
const SLIDE_MS = 100; // durée du glissement
const REDUCED = "(prefers-reduced-motion: reduce)";
const arrow = "pointer-events-auto flex size-11 cursor-pointer items-center justify-center rounded-full bg-night/80 pb-1 text-3xl leading-none hover:bg-night";

function subscribe(change: () => void) {
  const query = matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

/**
 * Un plat à la fois, une flèche de chaque côté de la carte, les plus récents d'abord. Le défilement est celui
 * du navigateur : pas d'attribut `style` (refusé par la CSP), et le doigt marche tout seul.
 */
export function PastDishes({ dishes }: { dishes: PastDishCard[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false); // souris ou clavier sur le carrousel
  const [choice, setChoice] = useState<boolean | null>(null);
  const reduced = useSyncExternalStore(subscribe, () => matchMedia(REDUCED).matches, () => false);
  const many = dishes.length > 1;
  // Qui préfère moins de mouvement ne voit rien bouger sans l'avoir demandé.
  const playing = choice ?? !reduced;
  const frame = useRef(0);
  // Un rendu à l'arrivée : l'arrêt se compte à partir de la fin du glissement.
  const [, setArrivals] = useState(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // Le glissement « smooth » du navigateur a une durée imposée : on l'anime nous-mêmes.
  function show(target: number) {
    const list = track.current;
    if (!list) return;
    const from = list.scrollLeft;
    const to = ((target + dishes.length) % dishes.length) * list.clientWidth;
    cancelAnimationFrame(frame.current);
    if (reduced) {
      list.scrollLeft = to;
      return;
    }
    // L'accroche ramènerait chaque image intermédiaire : on la suspend le temps du trajet.
    list.classList.remove("snap-x");
    let start: number | undefined;
    const step = (now: number) => {
      start ??= now;
      const done = Math.min(1, (now - start) / SLIDE_MS);
      list.scrollLeft = from + (to - from) * (1 - (1 - done) ** 3);
      if (done < 1) frame.current = requestAnimationFrame(step);
      else {
        list.classList.add("snap-x");
        setArrivals((n) => n + 1);
      }
    };
    frame.current = requestAnimationFrame(step);
  }

  useEffect(() => {
    if (!many || !playing || held) return;
    const timer = setTimeout(() => show(index + 1), PAUSE_MS);
    return () => clearTimeout(timer);
  });

  return (
    <div>
      <div
        className="relative"
        onMouseEnter={() => setHeld(true)}
        onMouseLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        <ul
          ref={track}
          aria-live={playing ? "off" : "polite"}
          onScroll={(event) => {
            const { scrollLeft, clientWidth } = event.currentTarget;
            setIndex(Math.round(scrollLeft / clientWidth));
          }}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-[32px] [scrollbar-width:none]"
        >
          {dishes.map((dish, i) => (
            <li
              key={dish.id}
              inert={i !== index}
              className={`grid w-full shrink-0 snap-start overflow-hidden rounded-[32px] bg-panel ${dish.photo ? "md:grid-cols-[1.3fr_1fr]" : ""}`}
            >
              {dish.photo && (
                <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[26rem]">
                  <img src={dish.photo} alt={dish.dish} width={1200} height={900} loading="lazy" className="absolute inset-0 size-full object-cover" />
                </div>
              )}
              <div className={`flex min-h-52 flex-col justify-center gap-3 py-6 md:py-10 md:pr-20 md:pl-10 ${dish.photo ? "px-6" : "px-16"}`}>
                <p className="text-sm font-bold text-ash first-letter:uppercase">{dish.day}</p>
                <h3 className="font-display text-[clamp(1.6rem,3vw,2.8rem)] leading-tight text-balance break-words">{dish.dish}</h3>
                {dish.clue && <p className="leading-relaxed text-ash">L’indice disait : « {dish.clue} »</p>}
              </div>
            </li>
          ))}
        </ul>
        {many && (
          // Sur téléphone la photo est en haut : les flèches se centrent sur elle, pas sur le texte.
          <div className="pointer-events-none absolute inset-x-0 top-0 flex aspect-[4/3] items-center justify-between px-3 md:bottom-0 md:aspect-auto">
            <button type="button" aria-label="Plat plus récent" onClick={() => show(index - 1)} className={arrow}>
              ‹
            </button>
            <button type="button" aria-label="Plat plus ancien" onClick={() => show(index + 1)} className={arrow}>
              ›
            </button>
          </div>
        )}
      </div>
      {many && (
        <div className="mt-2 flex items-center justify-center gap-4 text-sm font-extrabold">
          <p className="text-amber">
            <span className="sr-only">Plat </span>
            {index + 1}/{dishes.length}
          </p>
          <button type="button" onClick={() => setChoice(!playing)} className="min-h-11 cursor-pointer underline underline-offset-4">
            {playing ? "Pause" : "Lecture"}
          </button>
        </div>
      )}
    </div>
  );
}
