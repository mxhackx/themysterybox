/*
 * Rendus 3D (scripts/render-3d.py) superposés : box, couvercle, point d'interrogation.
 * <img> et non next/image : ce dernier pose un attribut style que la CSP refuse.
 */
/* eslint-disable @next/next/no-img-element */

export function MysteryBox() {
  const layer = "absolute inset-0 size-full";
  return (
    <div
      role="img"
      aria-label="La box s’ouvre sur un point d’interrogation"
      className="relative mx-auto aspect-square w-full max-w-[22rem] md:max-w-[29rem] xl:max-w-[min(42rem,72svh)]"
    >
      <div className={`${layer} translate-y-[12%]`}>
        <img src="/3d/box.webp" alt="" width={900} height={900} fetchPriority="high" className={layer} />
        <img src="/3d/lid.webp" alt="" width={900} height={900} className={`${layer} animate-lid translate-x-[-13%] translate-y-[-23%] -rotate-[13deg]`} />
      </div>
      <div className="absolute top-0 left-[44%] w-[48%] animate-emerge">
        <img src="/3d/question.webp" alt="" width={900} height={900} fetchPriority="high" className="w-full animate-float" />
      </div>
    </div>
  );
}
