import { useId } from "react";

const RAYS = 14;

// Des quartiers réguliers autour du centre, comme les rayons d'un soleil.
const rays = Array.from({ length: RAYS }, (_, i) => {
  const point = (turn: number) => {
    const angle = turn * 2 * Math.PI;
    return `${(200 + 320 * Math.cos(angle)).toFixed(1)},${(112 + 320 * Math.sin(angle)).toFixed(1)}`;
  };
  return `200,112 ${point(i / RAYS)} ${point((i + 0.5) / RAYS)}`;
});

/** Le plat pas encore dévoilé : un « ? » gris dans un halo de rayons. */
export function MysteryImage() {
  const glow = useId();
  return (
    <svg viewBox="0 0 400 224" aria-hidden="true" preserveAspectRatio="xMidYMid slice" className="aspect-video w-full">
      <defs>
        <radialGradient id={glow}>
          <stop offset="0" stopColor="#f4f4f5" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f4f4f5" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="224" fill="#4b4b52" />
      {rays.map((points) => (
        <polygon key={points} points={points} fill="#8b8b94" opacity="0.35" />
      ))}
      <circle cx="200" cy="112" r="150" fill={`url(#${glow})`} />
      <text x="200" y="152" textAnchor="middle" fontSize="116" fill="#e4e4e7" className="font-display">
        ?
      </text>
    </svg>
  );
}
