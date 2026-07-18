import type { PerspectiveKind } from "@prisma/client";
import { ExternalLink } from "@/components/ui/icons";

interface Perspective {
  id: string;
  kind: PerspectiveKind;
  holder: string;
  summary: string;
  source:
    | { id: string; url: string; title: string; outlet: { name: string } | null }
    | null;
}

/**
 * Multiple perspectives — the spec's signature trust feature. Views are
 * grouped by kind and clearly labeled (government, official statements,
 * industry, experts, international, news organizations) so readers see who
 * is speaking, each restated neutrally and linked to its source.
 */

const KIND_LABELS: Record<PerspectiveKind, string> = {
  GOVERNMENT: "Government",
  OFFICIAL_STATEMENT: "Official statements",
  INDUSTRY: "Industry",
  EXPERT: "Experts",
  INTERNATIONAL: "International",
  NEWS_ORGANIZATION: "News organizations",
  OTHER: "Other voices",
};

const KIND_ORDER: PerspectiveKind[] = [
  "GOVERNMENT",
  "OFFICIAL_STATEMENT",
  "INTERNATIONAL",
  "INDUSTRY",
  "EXPERT",
  "NEWS_ORGANIZATION",
  "OTHER",
];

export function Perspectives({ perspectives }: { perspectives: Perspective[] }) {
  if (perspectives.length === 0) return null;

  const byKind = new Map<PerspectiveKind, Perspective[]>();
  for (const perspective of perspectives) {
    const group = byKind.get(perspective.kind) ?? [];
    group.push(perspective);
    byKind.set(perspective.kind, group);
  }

  return (
    <section aria-labelledby="perspectives-heading" className="mt-10">
      <h2 id="perspectives-heading" className="text-lg font-semibold tracking-tight text-ink">
        Multiple perspectives
      </h2>
      <p className="mt-1 text-sm text-ink-muted">
        How different parties describe this story, each stated in their own framing and linked to
        the source.
      </p>

      <div className="mt-5 space-y-6">
        {KIND_ORDER.filter((kind) => byKind.has(kind)).map((kind) => (
          <div key={kind}>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-accent">
              {KIND_LABELS[kind]}
            </h3>
            <div className="mt-2 space-y-3">
              {(byKind.get(kind) ?? []).map((perspective) => (
                <blockquote
                  key={perspective.id}
                  className="rounded-lg border border-rule bg-surface p-4"
                >
                  <p className="text-sm font-medium text-ink">{perspective.holder}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                    {perspective.summary}
                  </p>
                  {perspective.source ? (
                    <a
                      href={perspective.source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs text-accent hover:underline"
                    >
                      {perspective.source.outlet?.name ?? "Source"}
                      <ExternalLink className="size-3" aria-hidden />
                    </a>
                  ) : null}
                </blockquote>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
