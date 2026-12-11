/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { ActionForm } from "./ActionForm";
import { saveChefProfile } from "./actions";

const MAX_SIDE = 1600;

/** Réduit dans le navigateur : envoi léger, et sans les métadonnées (lieu de la prise de vue…). */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Image illisible"))), "image/jpeg", 0.82),
  );
}

export function ChefForm({ name, photoUrl }: { name: string; photoUrl: string }) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState("");

  async function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    try {
      const blob = await shrink(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError("Choisis une image JPEG, PNG ou WebP.");
    }
  }

  return (
    <ActionForm
      className="flex flex-col gap-4"
      action={(form) => {
        if (photo) form.set("photo", photo.blob, "cheffe.jpg");
        return saveChefProfile(form);
      }}
    >
      <label className="flex flex-col gap-1.5 text-[13px] font-bold">
        Nom affiché sur l’accueil
        <input name="name" defaultValue={name} required maxLength={60} className="min-h-11 rounded-xl border border-line bg-night px-3" />
      </label>

      <img src={photo?.url ?? photoUrl} alt="Photo de la cheffe" width={320} height={400} className="aspect-[4/5] w-64 rounded-2xl object-cover" />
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
