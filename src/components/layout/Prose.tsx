/** Shared reading container for the static legal/about pages. */
export function Prose({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">{title}</h1>
      {updated ? <p className="mt-2 text-sm text-ink-muted">Last updated {updated}</p> : null}
      <div className="mt-8 space-y-6 leading-relaxed text-ink [&_a]:text-accent [&_a:hover]:underline [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-ink [&_p]:text-ink-muted [&_li]:text-ink-muted [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </div>
  );
}
