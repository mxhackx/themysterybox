"use client";

/* eslint-disable @next/next/no-img-element -- voir Marmite */
import { useState } from "react";

// Trajectoires des braises (classes et non attribut style, à cause de la CSP).
const sparks = [
  "[--x:-9rem] [--y:-6rem] bg-amber",
  "[--x:-6rem] [--y:-11rem] bg-flame",
  "[--x:-2rem] [--y:-13rem] bg-pink-500",
  "[--x:3rem] [--y:-12rem] bg-amber",
  "[--x:7rem] [--y:-9rem] bg-flame",
  "[--x:10rem] [--y:-4rem] bg-amber",
  "[--x:-10rem] [--y:-1rem] bg-flame",
  "[--x:9rem] [--y:1rem] bg-pink-500",
  "[--x:-4rem] [--y:-8rem] bg-violet",
  "[--x:5rem] [--y:-7rem] bg-violet",
];

const steam = [
  "left-[22%] size-28 [animation-delay:2.5s]",
  "left-[44%] size-36 [animation-delay:3.4s]",
  "left-[58%] size-24 [animation-delay:4.3s]",
];

const centered = "absolute top-[62%] left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full";
const layer = "absolute inset-0 size-full";

/**
 * La box tombe, pulse, s'ouvre et laisse sortir l'indice.
 * Les classes de base décrivent l'état final : sans animation, tout est déjà en place.
 */
export function RevealBox({ clue, children }: { clue: string | null; children: React.ReactNode }) {
  const [skipped, setSkipped] = useState(false);

  return (
    <div data-skipped={skipped || undefined} className="reveal flex flex-col items-center">
      <div className="relative aspect-square w-full max-w-[22rem]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -inset-1/4 animate-appear [animation-delay:2.3s]">
            <div className="rays size-full animate-rays" />
          </div>
          <div className={`${centered} size-72 animate-halo bg-radial from-flame/80 to-transparent to-70% opacity-40`} />
        </div>

        <div className="absolute inset-0 animate-drop">
          <div className="absolute inset-0 origin-[50%_70%] animate-charge">
            <div className="absolute inset-0 translate-y-[14%]">
              <img src="/3d/box.webp" alt="La box s’ouvre" width={900} height={900} className={layer} />
              <img src="/3d/lid.webp" alt="" width={900} height={900} className={`${layer} animate-pop translate-x-[-30%] translate-y-[-8%] -rotate-[24deg]`} />
            </div>
          </div>
        </div>

        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {steam.map((puff) => (
            <span key={puff} className={`absolute top-[34%] animate-steam rounded-full bg-radial from-violet-300/60 to-transparent to-70% opacity-0 ${puff}`} />
          ))}
          <span className={`${centered} size-80 animate-flash bg-radial from-white via-pink-300/70 to-transparent to-70% opacity-0`} />
          <span className={`${centered} size-52 animate-ring border-4 border-amber opacity-0`} />
          {sparks.map((spark) => (
            <span key={spark} className={`absolute top-[60%] left-1/2 size-2.5 animate-spark rounded-full opacity-0 ${spark}`} />
          ))}
        </div>

        {clue ? (
          <div className="absolute inset-x-2 top-0 animate-clue rounded-3xl border border-hairline bg-night p-5 text-center shadow-[0_18px_40px_rgb(76_29_149/0.18)]">
            <p className="text-[13px] font-extrabold text-crimson uppercase">Indice 2</p>
            <p className="mt-2 font-display text-xl leading-snug">« {clue} »</p>
          </div>
        ) : (
          <span aria-hidden="true" className="absolute inset-x-0 top-0 animate-clue text-center font-display text-[9rem] leading-none text-violet">
            ?
          </span>
        )}
      </div>

      {!skipped && (
        // Disparaît tout seul une fois l'animation finie.
        <button type="button" onClick={() => setSkipped(true)} className="min-h-11 animate-[fade-out_0.3s_3.6s_forwards] cursor-pointer text-[13px] font-bold text-ash underline motion-reduce:hidden">
          Passer l’animation
        </button>
      )}
      {children}
    </div>
  );
}
