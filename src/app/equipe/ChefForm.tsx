/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { shrinkImage } from "@/lib/shrink-image";
import { ActionForm } from "./ActionForm";
import { saveChefProfile } from "./actions";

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
      className="flex flex-col gap-4"
      action={(form) => {
        if (photo) form.set("photo", photo.blob, "chef.jpg");
        return saveChefProfile(form);
      }}
    >
      <label className="flex flex-col gap-1.5 text-[13px] font-bold">
        Nom affiché sur l’accueil
        <input name="name" defaultValue={name} required maxLength={60} className="min-h-11 rounded-xl border border-line bg-night px-3" />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] font-bold">
        Présentation
        <textarea name="presentation" defaultValue={presentation} rows={5} maxLength={500} placeholder="Son parcours, sa cuisine, ce qu’il aime préparer…" className="min-h-11 rounded-xl border border-line bg-night px-3 py-2" />
      </label>
      <p className="-mt-2 text-[13px] text-muted">Laisse vide pour garder le texte qui annonce les horaires et le stock.</p>

      <img src={photo?.url ?? photoUrl} alt="Photo du chef" width={320} height={400} className="aspect-[4/5] w-64 rounded-2xl object-cover" />
      <label className="flex min-h-11 w-fit cursor-pointer items-center rounded-xl border border-line px-4 text-sm font-extrabold has-focus-visible:outline-3 has-focus-visible:outline-flame">
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="sr-only" />
        Choisir une photo
      </label>
      <p className="text-[13px] text-muted">Une photo en hauteur rend mieux, visage dans la moitié haute.</p>
      <p role="alert" className="text-[13px] font-bold empty:sr-only">
        {error && `⚠ ${error}`}
      </p>

      <button type="submit" className="btn min-h-13 bg-flame text-night">
        Enregistrer
      </button>
    </ActionForm>
  );
}
