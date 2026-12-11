/* eslint-disable @next/next/no-img-element -- voir Marmite */
"use client";

import { useRef, useState } from "react";

export type PastDishCard = { id: number; day: string; dish: string; clue: string | null; photo: string | null };

const bar = "flex w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-panel text-3xl hover:bg-hairline md:w-16 md:rounded-[28px]";

/** Un plat à la fois, une barre de chaque côté. Les plus récents d'abord. */
export function PastDishes({ dishes }: { dishes: PastDishCard[] }) {
  const [index, setIndex] = useState(0);
  const touch = useRef(0);
  const many = dishes.length > 1;
  const dish = dishes[index];
  const move = (step: number) => setIndex((i) => (i + step + dishes.length) % dishes.length);

  return (
    <div className="flex items-stretch gap-2 md:gap-3">
      {many && (
        <button type="button" aria-label="Plat plus récent" onClick={() => move(-1)} className={bar}>
          ‹
        </button>
      )}
      <article
        aria-live="polite"
        onTouchStart={(event) => (touch.current = event.touches[0].clientX)}
        onTouchEnd={(event) => {
          const distance = event.changedTouches[0].clientX - touch.current;
          if (many && Math.abs(distance) > 50) move(distance < 0 ? 1 : -1);
        }}
        className={`grid min-w-0 flex-1 overflow-hidden rounded-[32px] bg-panel ${dish.photo ? "md:grid-cols-[1.3fr_1fr]" : ""}`}
      >
        {dish.photo && (
          <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[26rem]">
            <img key={dish.id} src={dish.photo} alt={dish.dish} width={1200} height={900} loading="lazy" className="absolute inset-0 size-full object-cover" />
          </div>
        )}
        <div className="flex min-h-52 flex-col justify-center gap-3 p-6 md:p-10">
          <p className="text-sm font-bold text-ash first-letter:uppercase">{dish.day}</p>
          <h3 className="font-display text-[clamp(1.6rem,3vw,2.8rem)] leading-tight text-balance break-words">{dish.dish}</h3>
          {dish.clue && <p className="leading-relaxed text-ash">L’indice disait : « {dish.clue} »</p>}
          {many && (
            <p className="text-sm font-extrabold text-amber">
              <span className="sr-only">Plat </span>
              {index + 1}/{dishes.length}
            </p>
          )}
        </div>
      </article>
      {many && (
        <button type="button" aria-label="Plat plus ancien" onClick={() => move(1)} className={bar}>
          ›
        </button>
      )}
    </div>
  );
}
