/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { shrinkImage } from "@/lib/shrink-image";
import { ActionForm } from "./ActionForm";
import { saveWeekPhoto } from "./actions";
import { card, cardTitle, note, secondary } from "./ui";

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
      className={`${card} flex flex-col gap-3`}
      action={(form) => {
        if (photo) form.set("photo", photo.blob, "plat.jpg");
        return saveWeekPhoto(form);
      }}
    >
      <input type="hidden" name="weekId" value={weekId} />
      <div className="flex flex-wrap items-center gap-4">
        {preview ? (
          <img src={preview} alt="Photo du plat" width={400} height={300} className="aspect-[4/3] w-48 max-w-full rounded-xl object-cover" />
        ) : (
          <div className="flex aspect-[4/3] w-48 max-w-full items-center justify-center rounded-xl border border-dashed border-line text-[13px] text-muted">Pas encore de photo</div>
        )}
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className={cardTitle}>Photo du plat</h2>
          <p className={note}>Visible sur l’accueil seulement après la livraison.</p>
          <div className="flex flex-wrap gap-2">
            <label className={secondary}>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="sr-only" />
              Choisir une photo
            </label>
            <button type="submit" disabled={!photo} className="btn min-h-11 bg-flame text-night disabled:opacity-50">
              Enregistrer la photo
            </button>
          </div>
        </div>
      </div>
      <p role="alert" className="text-[13px] font-bold empty:sr-only">
        {error && `⚠ ${error}`}
      </p>
    </ActionForm>
  );
}
