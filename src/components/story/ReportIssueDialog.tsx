"use client";

import { useActionState, useRef } from "react";
import { reportIssueAction, type IssueFormState } from "@/app/actions/issues";
import { Flag } from "@/components/ui/icons";

const REASONS: Array<{ value: string; label: string }> = [
  { value: "FACTUAL_ERROR", label: "A fact looks wrong" },
  { value: "OUTDATED", label: "The story is outdated" },
  { value: "MISSING_SOURCE", label: "A claim is missing its source" },
  { value: "BROKEN_LINK", label: "A source link is broken" },
  { value: "MISLEADING_FRAMING", label: "The framing feels misleading" },
  { value: "OTHER", label: "Something else" },
];

const initialState: IssueFormState = { status: "idle" };

/**
 * "Report an issue" — native <dialog> for free focus trapping and Escape
 * handling. Open to everyone; the optional email is used only to follow up
 * on this specific report.
 */
export function ReportIssueDialog({ storyId }: { storyId: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, formAction, pending] = useActionState(reportIssueAction, initialState);

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="flex items-center gap-1.5 rounded-full border border-rule px-3.5 py-1.5 text-sm font-medium text-ink-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Flag className="size-4" aria-hidden />
        Report an issue
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="report-issue-title"
        className="m-auto w-full max-w-md rounded-xl border border-rule bg-surface-raised p-0 text-ink shadow-xl backdrop:bg-black/40"
      >
        {state.status === "sent" ? (
          <div className="p-6">
            <h2 id="report-issue-title" className="text-lg font-semibold">
              Report sent
            </h2>
            <p className="mt-2 text-sm text-ink-muted">{state.message}</p>
            <form method="dialog" className="mt-5 text-right">
              <button className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-ink">
                Close
              </button>
            </form>
          </div>
        ) : (
          <form action={formAction} className="p-6">
            <h2 id="report-issue-title" className="text-lg font-semibold">
              Report an issue
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Reports go straight to our editors. No account needed.
            </p>

            <input type="hidden" name="storyId" value={storyId} />

            <fieldset className="mt-4">
              <legend className="text-sm font-medium">What’s wrong?</legend>
              <div className="mt-2 space-y-1.5">
                {REASONS.map((reason, index) => (
                  <label key={reason.value} className="flex items-center gap-2.5 text-sm">
                    <input
                      type="radio"
                      name="reason"
                      value={reason.value}
                      defaultChecked={index === 0}
                      className="accent-(--accent)"
                    />
                    {reason.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="mt-4 block text-sm font-medium">
              Details <span className="font-normal text-ink-muted">(optional)</span>
              <textarea
                name="details"
                rows={3}
                maxLength={2000}
                className="mt-1.5 w-full rounded-lg border border-rule bg-surface p-2.5 text-sm focus:outline-none focus-visible:border-accent"
              />
            </label>

            <label className="mt-3 block text-sm font-medium">
              Email for follow-up <span className="font-normal text-ink-muted">(optional)</span>
              <input
                type="email"
                name="contactEmail"
                autoComplete="email"
                className="mt-1.5 w-full rounded-lg border border-rule bg-surface p-2.5 text-sm focus:outline-none focus-visible:border-accent"
              />
            </label>

            {state.status === "error" ? (
              <p role="alert" className="mt-3 text-sm text-accent">
                {state.message}
              </p>
            ) : null}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="rounded-full border border-rule px-4 py-1.5 text-sm font-medium text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending}
                className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-ink disabled:opacity-60"
              >
                {pending ? "Sending…" : "Send report"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
