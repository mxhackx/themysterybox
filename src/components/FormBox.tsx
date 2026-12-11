/* eslint-disable @next/next/no-img-element -- voir Marmite */

// Le couvercle se referme à mesure qu'on avance (la box s'ouvre après le paiement).
const lid = {
  open: "translate-x-[-9%] translate-y-[-20%] -rotate-[11deg]",
  half: "translate-x-[-4%] translate-y-[-10%] -rotate-[5deg]",
  closed: "",
};

export function FormBox({ step, steps }: { step: number; steps: number }) {
  const state = step === 0 ? lid.open : step === steps - 1 ? lid.closed : lid.half;
  const layer = "absolute inset-0 size-full";
  return (
    <div aria-hidden="true" className="relative -my-4 -mr-3 size-28 shrink-0">
      <img src="/3d/box.webp" alt="" width={900} height={900} fetchPriority="high" className={layer} />
      <img src="/3d/lid.webp" alt="" width={900} height={900} fetchPriority="high" className={`${layer} transition-all duration-500 ease-[cubic-bezier(0.3,1.4,0.5,1)] ${state}`} />
    </div>
  );
}
