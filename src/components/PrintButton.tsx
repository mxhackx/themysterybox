"use client";

/** La boîte d'impression du navigateur permet aussi d'enregistrer en PDF. */
export function PrintButton({ label, className }: { label: string; className: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={className}>
      {label}
    </button>
  );
}
