/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { shrinkImage } from "@/lib/shrink-image";
import { ActionForm } from "./ActionForm";
import { saveWeekPhoto } from "./actions";

export function DishPhotoForm({ weekId, photoUrl }: { weekId: number; photoUrl: string | null }) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState("");
  const preview = photo?.url ?? photoUrl;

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
      className="flex flex-col gap-3"
      action={(form) => {
        if (photo) form.set("photo", photo.blob, "plat.jpg");
        return saveWeekPhoto(form);
      }}
    >
      <input type="hidden" name="weekId" value={weekId} />
      <h2 className="text-[15px] font-extrabold">Photo du plat</h2>
      <p className="text-[13px] text-muted">Visible sur l’accueil seulement après la livraison.</p>
      {preview && <img src={preview} alt="Photo du plat" width={400} height={300} className="aspect-[4/3] w-72 max-w-full rounded-2xl object-cover" />}
      <label className="flex min-h-11 w-fit cursor-pointer items-center rounded-xl border border-line px-4 text-sm font-extrabold has-focus-visible:outline-3 has-focus-visible:outline-flame">
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="sr-only" />
        Choisir une photo
      </label>
      <p role="alert" className="text-[13px] font-bold empty:sr-only">
        {error && `⚠ ${error}`}
      </p>
      <button type="submit" disabled={!photo} className="btn min-h-11 w-fit bg-flame text-night disabled:opacity-50">
        Enregistrer la photo
      </button>
    </ActionForm>
  );
}
