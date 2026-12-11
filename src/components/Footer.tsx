import Link from "next/link";
import { box } from "@/config/box";

const link = "inline-flex min-h-11 items-center underline-offset-4 hover:underline";

/** Une seule ligne : contact et pages légales. */
export function Footer({ className = "" }: { className?: string }) {
  return (
    <footer className={`flex flex-wrap items-center justify-center gap-x-3 px-2 text-[11px] font-bold text-ash sm:gap-x-5 sm:text-xs ${className}`}>
      <a href={`tel:${box.contact}`} className={link}>
        Contact : {box.contact}
      </a>
      <Link href="/mentions-legales" className={link}>
        Mentions légales
      </Link>
      <Link href="/confidentialite" className={link}>
        Confidentialité
      </Link>
    </footer>
  );
}
