/*
 * Marmite 3D (scripts/render-3d.py) ; la vapeur (scripts/steam.py) est animée ici.
 * Toute la scène est en miroir : le couvercle s'entrouvre à droite, loin du texte.
 * <img> et non next/image : ce dernier pose un attribut style que la CSP refuse.
 */
/* eslint-disable @next/next/no-img-element */

const layer = "absolute inset-0 size-full";

/* Le même panache, décalé dans le temps et retourné, pour que la vapeur ne se répète pas à l'œil. */
const plumes = [
  "[animation-delay:0s]",
  "-scale-x-100 [animation-delay:-1.75s]",
  "[animation-delay:-3.5s]",
  "-scale-x-100 [animation-delay:-5.25s]",
];

export function Marmite() {
  return (
    <div
      role="img"
      aria-label="Une marmite fume sous son couvercle entrouvert"
      className="relative mx-auto aspect-square w-full max-w-[22rem] md:max-w-[30rem] xl:max-w-[min(42rem,74svh)]"
    >
      <div className={`${layer} -scale-x-100`}>
        {/* Halo flou derrière la marmite. */}
        <div className="absolute inset-[18%] top-[30%] rounded-full bg-flame/35 blur-[70px]" />
        <div className="absolute inset-x-[12%] bottom-[8%] h-[22%] animate-simmer rounded-full bg-radial from-flame/70 to-transparent to-70%" />
        {/* La marmite et son couvercle frémissent ensemble, comme sur le feu. */}
        <div className={`${layer} origin-[50%_74%] animate-boil`}>
          <img src="/3d/pot.webp" alt="" width={900} height={900} fetchPriority="high" className={layer} />
          <img src="/3d/pot-lid.webp" alt="" width={900} height={900} fetchPriority="high" className={`${layer} origin-[80%_39%] translate-y-[3%] rotate-[6deg] animate-rattle`} />
        </div>
        <div className="absolute top-[-25%] left-[3%] h-[72%] w-[48%]">
          {plumes.map((plume) => (
            <img key={plume} src="/3d/steam.webp" alt="" width={400} height={600} className={`${layer} animate-plume opacity-0 ${plume}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
