/* eslint-disable @next/next/no-img-element -- voir Marmite */

/** Photo du compte, ou silhouette par défaut. `version` force le rechargement après un changement. */
export function Avatar({ hasPhoto, version, className }: { hasPhoto: boolean; version?: number; className: string }) {
  const shape = `shrink-0 overflow-hidden rounded-full ${className}`;
  if (hasPhoto) {
    return <img src={`/compte/photo${version ? `?v=${version}` : ""}`} alt="" width={256} height={256} className={`${shape} object-cover`} />;
  }
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={`${shape} bg-[#b8bbc2] fill-white`}>
      <circle cx="20" cy="15.5" r="7.5" />
      <path d="M20 25c-8.5 0-14 4.8-14.5 11.5V40h29v-3.5C34 29.8 28.5 25 20 25z" />
    </svg>
  );
}
