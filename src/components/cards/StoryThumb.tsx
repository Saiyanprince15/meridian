import Image from "next/image";
import { PlaceholderArt } from "@/components/cards/PlaceholderArt";

interface StoryThumbProps {
  slug: string;
  headline: string;
  thumbnailUrl: string | null;
  thumbnailKind: "SOURCE" | "GENERATED";
  sizes: string;
  priority?: boolean;
}

/**
 * Every thumbnail path is honest about what it is: real source images render
 * plainly, AI fallbacks carry a visible "AI illustration" label, and stories
 * with no image get the deterministic meridian placeholder — never a fake
 * photo. Decorative in card context, so the image alt stays empty and the
 * headline does the describing.
 */
export function StoryThumb({
  slug,
  headline,
  thumbnailUrl,
  thumbnailKind,
  sizes,
  priority = false,
}: StoryThumbProps) {
  if (!thumbnailUrl) {
    return <PlaceholderArt seed={slug} />;
  }
  return (
    <>
      <Image
        src={thumbnailUrl}
        alt={thumbnailKind === "GENERATED" ? `AI illustration for: ${headline}` : ""}
        fill
        sizes={sizes}
        priority={priority}
        className="object-cover"
      />
      {thumbnailKind === "GENERATED" ? (
        <span className="absolute bottom-2 right-2 rounded-sm bg-surface/90 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-ink-muted">
          AI illustration
        </span>
      ) : null}
    </>
  );
}
