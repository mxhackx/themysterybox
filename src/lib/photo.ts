// Photos envoyées par l'équipe : le navigateur les réduit, le serveur vérifie.

/** Sous la limite d'envoi d'une action serveur (1 Mo). */
export const MAX_PHOTO_BYTES = 900_000;

/** Le navigateur envoie du JPEG : on vérifie la signature et le poids. */
export const isAcceptablePhoto = (photo: Buffer) =>
  photo.length > 3 && photo.length <= MAX_PHOTO_BYTES && photo[0] === 0xff && photo[1] === 0xd8 && photo[2] === 0xff;
