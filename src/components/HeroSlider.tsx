"use client";

import { useState } from "react";

type Slide = { tone: string; background?: React.ReactNode; content: React.ReactNode };

/** Cadre du hero, en-tête compris. Deux diapos changées à la main : rien ne défile tout seul. */
export function HeroSlider({ header, slides }: { header: React.ReactNode; slides: Slide[] }) {
  const [current, setCurrent] = useState(0);
  const slide = slides[current];

  return (
    <>
      <div className={`relative flex flex-col overflow-hidden rounded-[36px] md:min-h-[max(38rem,calc(100svh-5.5rem))] ${slide.tone}`}>
        {slide.background}
        <div className="relative z-20">{header}</div>
        {slides.map((s, i) => (
          <div key={i} hidden={i !== current} className="relative flex-1 not-[[hidden]]:flex">
            {s.content}
          </div>
        ))}
      </div>
      <div className="flex justify-center pt-2">
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Voir la diapo ${i + 1}`}
            aria-pressed={i === current}
            onClick={() => setCurrent(i)}
            className="flex size-11 cursor-pointer items-center justify-center"
          >
            <span className={`size-3 rounded-full border-2 border-cream ${i === current ? "bg-cream" : ""}`} />
          </button>
        ))}
      </div>
    </>
  );
}
