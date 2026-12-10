import Link from "next/link";

export function OrderLink({ children }: { children: React.ReactNode }) {
  return (
    <Link href="/commander" className="btn min-h-14 bg-flame text-night">
      {children}
    </Link>
  );
}
