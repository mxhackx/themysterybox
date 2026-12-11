/* eslint-disable @next/next/no-img-element -- voir Marmite */
"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

export type PastDishCard = { id: number; day: string; dish: string; clue: string | null; photo: string | null };

const PAUSE_MS = 1000; // arrêt sur chaque plat
const SLIDE_MS = 300; // durée du glissement
const REDUCED = "(prefers-reduced-motion: reduce)";
const arrow = "pointer-events-auto flex size-11 cursor-pointer items-center justify-center rounded-full bg-night/80 pb-1 text-3xl leading-none hover:bg-night";

function subscribe(change: () => void) {
  const query = matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

/**
 * Un plat à la fois, les plus récents d'abord, en rotation sans fin. Le plat affiché est toujours
 * le premier de la liste : après chaque glissement on la fait tourner, sans copie ni retour en
 * arrière. On déplace le défilement, pas un attribut `style` (refusé par la CSP).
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
  const moving = useRef(false);
  const touch = useRef(0);
  // Un rendu à l'arrivée : l'arrêt se compte à partir de la fin du glissement.
  const [, setArrivals] = useState(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const order = [...dishes.slice(index), ...dishes.slice(0, index)];

  /** `step` : 1 vers le plat suivant, -1 vers le précédent. */
  function show(step: 1 | -1) {
    const list = track.current;
    if (!list || moving.current) return;
    const next = (index + step + dishes.length) % dishes.length;
    if (reduced) return setIndex(next);

    moving.current = true;
    const width = list.clientWidth;
    // En arrière : le plat voulu passe d'abord devant, puis on glisse jusqu'à lui.
    if (step < 0) {
      flushSync(() => setIndex(next));
      list.scrollLeft = width;
    }
    const from = step > 0 ? 0 : width;
    const to = step > 0 ? width : 0;
    let start: number | undefined;
    const draw = (now: number) => {
      start ??= now;
      const done = Math.min(1, (now - start) / SLIDE_MS);
      list.scrollLeft = from + (to - from) * (1 - (1 - done) ** 3);
      if (done < 1) {
        frame.current = requestAnimationFrame(draw);
        return;
      }
      moving.current = false;
      flushSync(() => {
        if (step > 0) setIndex(next);
        setArrivals((n) => n + 1);
      });
      list.scrollLeft = 0;
    };
    frame.current = requestAnimationFrame(draw);
  }

  useEffect(() => {
    if (!many || !playing || held || moving.current) return;
    const timer = setTimeout(() => show(1), PAUSE_MS);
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
          onTouchStart={(event) => (touch.current = event.touches[0].clientX)}
          onTouchEnd={(event) => {
            const distance = event.changedTouches[0].clientX - touch.current;
            if (many && Math.abs(distance) > 50) show(distance < 0 ? 1 : -1);
          }}
          className="flex touch-pan-y overflow-hidden rounded-[32px]"
        >
          {order.map((dish, i) => (
            <li
              key={dish.id}
              inert={i !== 0}
              className={`grid w-full shrink-0 overflow-hidden rounded-[32px] bg-panel ${dish.photo ? "md:grid-cols-[1.3fr_1fr]" : ""}`}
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
            <button type="button" aria-label="Plat plus récent" onClick={() => show(-1)} className={arrow}>
              ‹
            </button>
            <button type="button" aria-label="Plat plus ancien" onClick={() => show(1)} className={arrow}>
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
