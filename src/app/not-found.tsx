import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-5 text-center">
      <h1 className="font-display text-4xl">Page introuvable</h1>
      <Link href="/" className="font-bold underline underline-offset-4">
        Revenir à l’accueil
      </Link>
    </main>
  );
}
