"use client";

/**
 * Route error boundary: readable failure instead of a bare 500. The digest
 * links what the reader saw to the server log line.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-20 text-center sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">
        Something went wrong
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">
        The page hit a server error. It has been logged
        {error.digest ? ` (reference ${error.digest})` : ""} — trying again often
        works, and if it keeps happening the /api/health endpoint reports what2019s
        misconfigured.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-ink"
      >
        Try again
      </button>
    </div>
  );
}
