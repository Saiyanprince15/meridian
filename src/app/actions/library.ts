"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
  clearHistory,
  markRead,
  toggleBookmark,
  toggleReadLater,
} from "@/services/library";

/**
 * Library mutations. Each action is a thin auth guard around the service —
 * anonymous calls resolve to "unauthenticated" so client components can
 * route people to /signin instead of failing.
 */

export type LibraryActionResult =
  | { status: "ok"; active: boolean }
  | { status: "unauthenticated" };

export async function toggleBookmarkAction(storyId: string): Promise<LibraryActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { status: "unauthenticated" };
  const active = await toggleBookmark(session.user.id, storyId);
  revalidatePath("/library");
  return { status: "ok", active };
}

export async function toggleReadLaterAction(storyId: string): Promise<LibraryActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { status: "unauthenticated" };
  const active = await toggleReadLater(session.user.id, storyId);
  revalidatePath("/library");
  return { status: "ok", active };
}

/** Silently no-ops for anonymous readers — history is opt-in via account. */
export async function markReadAction(storyId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;
  await markRead(session.user.id, storyId);
}

export async function clearHistoryAction(): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;
  await clearHistory(session.user.id);
  revalidatePath("/library");
}
