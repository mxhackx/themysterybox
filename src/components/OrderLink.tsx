import Link from "next/link";

export function OrderLink({ children }: { children: React.ReactNode }) {
  return (
    <Link href="/commander" className="btn min-h-14 bg-flame px-9 text-base text-night shadow-lg">
      {children}
    </Link>
  );
}
