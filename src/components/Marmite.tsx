/*
 * Marmite 3D (scripts/render-3d.py) ; la vapeur est dessinée ici.
 * Toute la scène est en miroir : le couvercle s'entrouvre à droite, loin du texte.
 * <img> et non next/image : ce dernier pose un attribut style que la CSP refuse.
 */
/* eslint-disable @next/next/no-img-element */

const layer = "absolute inset-0 size-full";

/* Volutes : un trait flou qui parcourt sa courbe, de l'ouverture vers le haut. */
const wisps = [
  { d: "M27 39 C16 32 30 25 19 17 C11 11 20 5 15 -3", width: 6.5, delay: "[animation-delay:0s]" },
  { d: "M34 36 C42 28 27 22 36 13 C43 6 33 2 37 -6", width: 8, delay: "[animation-delay:1.2s]" },
  { d: "M23 41 C13 38 17 30 9 26 C1 21 11 15 5 8", width: 5, delay: "[animation-delay:2.1s]" },
  { d: "M31 37 C25 29 38 24 29 16 C22 10 30 6 26 0", width: 4, delay: "[animation-delay:3s]" },
];

const puff = "absolute animate-steam rounded-full bg-radial from-cream/60 to-transparent to-70% opacity-0";
const puffs = [
  "top-[18%] left-[8%] size-[28%] [animation-delay:0s]",
  "top-[12%] left-[16%] size-[34%] [animation-delay:1.1s]",
  "top-[20%] left-[22%] size-[24%] [animation-delay:2.3s]",
];

export function Marmite() {
  return (
    <div
      role="img"
      aria-label="Une marmite fume sous son couvercle entrouvert"
      className="relative mx-auto aspect-square w-full max-w-[22rem] md:max-w-[30rem] xl:max-w-[min(42rem,74svh)]"
    >
      <div className={`${layer} translate-y-[8%] -scale-x-100`}>
        {/* Halo flou derrière la marmite. */}
        <div className="absolute inset-[18%] top-[30%] rounded-full bg-flame/35 blur-[70px]" />
        <div className="absolute inset-x-[12%] bottom-[8%] h-[22%] animate-simmer rounded-full bg-radial from-flame/70 to-transparent to-70%" />
        <img src="/3d/pot.webp" alt="" width={900} height={900} fetchPriority="high" className={layer} />
        <img src="/3d/pot-lid.webp" alt="" width={900} height={900} className={`${layer} origin-[80%_39%] rotate-[8deg] animate-rattle`} />

        {puffs.map((p) => (
          <span key={p} className={`${puff} ${p}`} />
        ))}
        <svg viewBox="0 0 100 100" className={`${layer} overflow-visible fill-none stroke-cream blur-[10px]`}>
          {wisps.map((w) => (
            <path key={w.d} d={w.d} pathLength={100} strokeWidth={w.width} strokeLinecap="round" strokeDasharray="65 200" className={`animate-wisp opacity-0 ${w.delay}`} />
          ))}
        </svg>
      </div>
    </div>
  );
}
