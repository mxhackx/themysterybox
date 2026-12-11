/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { shrinkImage } from "@/lib/shrink-image";
import { ActionForm } from "./ActionForm";
import { saveChefProfile } from "./actions";
import { card, field, fieldLabel, note, secondary } from "./ui";

export function ChefForm({ name, presentation, photoUrl }: { name: string; presentation: string; photoUrl: string }) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState("");

  async function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    try {
      const blob = await shrinkImage(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError("Choisis une image JPEG, PNG ou WebP.");
    }
  }

  return (
    <ActionForm
      className="grid max-w-4xl items-start gap-4 md:grid-cols-[16rem_minmax(0,1fr)]"
      action={(form) => {
        if (photo) form.set("photo", photo.blob, "chef.jpg");
        return saveChefProfile(form);
      }}
      bar={
        <button type="submit" className="btn min-h-11 bg-flame px-8 text-night">
          Enregistrer
        </button>
      }
    >
      <section className={`${card} flex flex-col items-center gap-3 text-center`}>
        <img src={photo?.url ?? photoUrl} alt="Photo du chef" width={320} height={400} className="aspect-[4/5] w-full max-w-56 rounded-xl object-cover" />
        <label className={secondary}>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="sr-only" />
          Choisir une photo
        </label>
        <p className={note}>Une photo en hauteur rend mieux, visage dans la moitié haute.</p>
        <p role="alert" className="text-[13px] font-bold empty:sr-only">
          {error && `⚠ ${error}`}
        </p>
      </section>
      <section className={`${card} flex flex-col gap-4`}>
        <label className={fieldLabel}>
          Nom affiché sur l’accueil
          <input name="name" defaultValue={name} required maxLength={60} className={field} />
        </label>
        <label className={fieldLabel}>
          Présentation
          <textarea name="presentation" defaultValue={presentation} rows={8} maxLength={500} placeholder="Son parcours, sa cuisine, ce qu’il aime préparer…" className={field} />
        </label>
        <p className={note}>Laisse vide pour garder le texte qui annonce les horaires et le stock.</p>
      </section>
    </ActionForm>
  );
}
