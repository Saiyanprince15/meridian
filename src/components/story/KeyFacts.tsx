import { ExternalLink } from "@/components/ui/icons";

interface Fact {
  id: string;
  content: string;
  source: { id: string; url: string; title: string } | null;
}

/** Key facts: short, attributed statements — the spec's at-a-glance layer. */
export function KeyFacts({ facts }: { facts: Fact[] }) {
  if (facts.length === 0) return null;
  return (
    <section aria-labelledby="key-facts-heading" className="mt-10">
      <h2 id="key-facts-heading" className="text-sm font-semibold uppercase tracking-wider text-ink-muted">
        Key facts
      </h2>
      <ul className="mt-3 space-y-2.5">
        {facts.map((fact) => (
          <li key={fact.id} className="flex gap-3 rounded-lg border border-rule bg-surface p-3.5">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
            <p className="text-sm leading-relaxed text-ink">
              {fact.content}
              {fact.source ? (
                <a
                  href={fact.source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-1.5 inline-flex items-center gap-0.5 text-xs text-accent hover:underline"
                >
                  source
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              ) : null}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
