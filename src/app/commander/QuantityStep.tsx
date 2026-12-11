import { box } from "@/config/box";

const button = "size-11 cursor-pointer rounded-full border-[1.5px] border-line text-xl font-extrabold disabled:cursor-default disabled:opacity-40";

export function QuantityStep({ quantity, onChange }: { quantity: number; onChange: (quantity: number) => void }) {
  return (
    <div>
      <div role="group" aria-label="Nombre de box" className="flex items-center justify-between gap-3 border-b-[1.5px] border-line pb-2">
        <span className="text-[15px] font-extrabold">Combien de box ?</span>
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Une box de moins" disabled={quantity <= 1} onClick={() => onChange(quantity - 1)} className={button}>
            −
          </button>
          <output aria-live="polite" className="w-6 text-center text-[22px] font-extrabold">
            {quantity}
          </output>
          <button type="button" aria-label="Une box de plus" disabled={quantity >= box.maxPerOrder} onClick={() => onChange(quantity + 1)} className={button}>
            +
          </button>
        </div>
      </div>
      {quantity > 1 && <p className="mt-2 text-[13px] text-ash">Pense aux allergies de tous ceux qui vont manger.</p>}
    </div>
  );
}
