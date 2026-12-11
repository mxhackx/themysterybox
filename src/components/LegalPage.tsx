import Link from "next/link";
import { Footer } from "./Footer";

export function LegalPage({ title, sections }: { title: string; sections: [heading: string, lines: string[]][] }) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-5 py-6">
        <Link href="/" className="inline-flex min-h-11 items-center self-start text-sm font-extrabold">
          Accueil
        </Link>
        <h1 className="font-display text-3xl break-words">{title}</h1>
        {sections.map(([heading, lines]) => (
          <section key={heading}>
            <h2 className="text-lg font-extrabold">{heading}</h2>
            {lines.map((line) => (
              <p key={line} className="mt-2 leading-relaxed text-ash">
                {line}
              </p>
            ))}
          </section>
        ))}
      </main>
      <Footer className="py-2" />
    </>
  );
}
