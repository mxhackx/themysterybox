"use client";

import { useState, useTransition } from "react";
import { Avatar } from "@/components/Avatar";
import { changePhoto } from "./actions";

const SIZE = 256;

/** Recadre au carré et réduit dans le navigateur : quelques kilo-octets, sans les métadonnées. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  canvas.getContext("2d")!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Image illisible"))), "image/jpeg", 0.85),
  );
}

export function PhotoPicker({ hasPhoto }: { hasPhoto: boolean }) {
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();

  function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    startTransition(async () => {
      try {
        const form = new FormData();
        form.set("photo", await shrink(file), "photo.jpg");
        if (await changePhoto(form)) setVersion(Date.now());
        else setError("Cette image n’a pas pu être enregistrée.");
      } catch {
        setError("Choisis une image JPEG, PNG ou WebP.");
      }
    });
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <Avatar hasPhoto={hasPhoto} version={version} className="size-28" />
      <label className="flex min-h-11 cursor-pointer items-center text-sm font-bold underline has-focus-visible:outline-3 has-focus-visible:outline-flame">
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} disabled={busy} className="sr-only" />
        {busy ? "Envoi…" : hasPhoto ? "Changer ma photo" : "Ajouter ma photo"}
      </label>
      <p role="alert" className="text-[13px] font-bold">
        {error && `⚠ ${error}`}
      </p>
    </div>
  );
}
