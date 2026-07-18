/**
 * Deterministic placeholder art for stories without a thumbnail: a quiet
 * wireframe of meridian lines (the brand's namesake), tilted and weighted by
 * a hash of the story slug so every story gets a stable, unique variant.
 * Pure SVG drawing with theme tokens — no image request, adapts to all
 * three themes automatically, and never pretends to be a photograph.
 */

function hash(text: string): number {
  let value = 0;
  for (let index = 0; index < text.length; index += 1) {
    value = (value * 31 + text.charCodeAt(index)) | 0;
  }
  return Math.abs(value);
}

export function PlaceholderArt({ seed, label }: { seed: string; label?: string }) {
  const seedHash = hash(seed);
  const tilt = (seedHash % 29) - 14; // -14°..14°
  const arcCount = 3 + (seedHash % 3); // 3..5 meridians
  const discAngle = ((seedHash >> 3) % 360) * (Math.PI / 180);
  const discX = 200 + Math.cos(discAngle) * 64;
  const discY = 112 + Math.sin(discAngle) * 40;

  const meridians = Array.from({ length: arcCount }, (_, index) => {
    const rx = 24 + (index * 76) / Math.max(1, arcCount - 1);
    return (
      <ellipse
        key={index}
        cx="200"
        cy="112"
        rx={rx}
        ry="96"
        opacity={0.55 - index * 0.09}
      />
    );
  });

  const decorative = label === undefined || label === "";
  return (
    <svg
      viewBox="0 0 400 224"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
      className="size-full bg-background"
      preserveAspectRatio="xMidYMid slice"
    >
      <g
        transform={`rotate(${tilt} 200 112)`}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="1.5"
      >
        <ellipse cx="200" cy="112" rx="100" ry="96" opacity="0.7" />
        {meridians}
        <line x1="100" y1="112" x2="300" y2="112" opacity="0.35" />
      </g>
      <circle cx={discX} cy={discY} r="7" fill="var(--accent)" opacity="0.85" />
    </svg>
  );
}
