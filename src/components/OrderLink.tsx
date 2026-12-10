import Link from "next/link";

/** Pilule avec relief et pastille fléchée. */
export function OrderLink({ children }: { children: React.ReactNode }) {
  return (
    <Link
      href="/commander"
      className="group inline-flex min-h-14 items-center gap-4 rounded-full bg-flame py-1.5 pr-1.5 pl-7 text-sm font-extrabold text-night uppercase shadow-[0_6px_0_var(--color-garnet)] transition hover:translate-y-0.5 hover:shadow-[0_4px_0_var(--color-garnet)] active:translate-y-1.5 active:shadow-none"
    >
      {children}
      <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-night text-lg text-cream transition-transform group-hover:translate-x-0.5">
        →
      </span>
    </Link>
  );
}
