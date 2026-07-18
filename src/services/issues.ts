import type { IssueReason, IssueReport } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * "Report an issue" — a core trust feature, available on every story to
 * everyone (no account needed). Reports queue for editorial review.
 */

export interface IssueInput {
  storyId: string;
  reason: IssueReason;
  details?: string;
  contactEmail?: string;
}

export async function createIssueReport(input: IssueInput): Promise<IssueReport> {
  return db.issueReport.create({
    data: {
      storyId: input.storyId,
      reason: input.reason,
      details: input.details?.slice(0, 2000),
      contactEmail: input.contactEmail?.slice(0, 200),
    },
  });
}
