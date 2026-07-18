import { formatDate } from "@/lib/time";

interface TimelineItem {
  id: string;
  occurredAt: Date;
  title: string;
  detail: string | null;
  source: { id: string; url: string; title: string } | null;
}

/** How the story developed, oldest to newest (spec: story timeline). */
export function Timeline({ events }: { events: TimelineItem[] }) {
  if (events.length === 0) return null;
  return (
    <section aria-labelledby="timeline-heading" className="mt-10">
      <h2 id="timeline-heading" className="text-sm font-semibold uppercase tracking-wider text-ink-muted">
        How it developed
      </h2>
      <ol className="mt-4 space-y-0">
        {events.map((event, index) => (
          <li key={event.id} className="relative flex gap-4 pb-6 last:pb-0">
            <div className="flex flex-col items-center">
              <span className="mt-1 size-3 shrink-0 rounded-full border-2 border-accent bg-surface" aria-hidden />
              {index < events.length - 1 ? (
                <span className="w-px flex-1 bg-rule" aria-hidden />
              ) : null}
            </div>
            <div className="flex-1 pb-1">
              <time
                dateTime={event.occurredAt.toISOString()}
                className="text-xs font-medium uppercase tracking-wide text-ink-muted"
              >
                {formatDate(event.occurredAt)}
              </time>
              <p className="mt-0.5 font-medium text-ink">{event.title}</p>
              {event.detail ? (
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">{event.detail}</p>
              ) : null}
              {event.source ? (
                <a
                  href={event.source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-block text-xs text-accent hover:underline"
                >
                  Source
                </a>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
