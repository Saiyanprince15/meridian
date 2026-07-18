"use server";

import { z } from "zod";
import { createIssueReport } from "@/services/issues";

/** "Report an issue" — open to everyone, no account required (trust feature). */

const issueSchema = z.object({
  storyId: z.string().min(1),
  reason: z.enum([
    "FACTUAL_ERROR",
    "OUTDATED",
    "MISSING_SOURCE",
    "BROKEN_LINK",
    "MISLEADING_FRAMING",
    "OTHER",
  ]),
  details: z.string().max(2000).optional(),
  contactEmail: z.union([z.literal(""), z.email()]).optional(),
});

export interface IssueFormState {
  status: "idle" | "sent" | "error";
  message?: string;
}

export async function reportIssueAction(
  _previous: IssueFormState,
  formData: FormData,
): Promise<IssueFormState> {
  const parsed = issueSchema.safeParse({
    storyId: formData.get("storyId"),
    reason: formData.get("reason"),
    details: formData.get("details")?.toString() || undefined,
    contactEmail: formData.get("contactEmail")?.toString() || undefined,
  });
  if (!parsed.success) {
    return { status: "error", message: "Please pick a reason and check the email format." };
  }
  try {
    await createIssueReport({
      storyId: parsed.data.storyId,
      reason: parsed.data.reason,
      details: parsed.data.details,
      contactEmail: parsed.data.contactEmail || undefined,
    });
    return { status: "sent", message: "Thanks — the report is with our editors." };
  } catch {
    return { status: "error", message: "Something went wrong sending the report. Try again." };
  }
}
