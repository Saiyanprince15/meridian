"use server";

import type { Theme } from "@prisma/client";
import { auth } from "@/auth";
import { updatePreferences } from "@/services/preferences";

/**
 * Persist a signed-in reader's theme/reading size so it follows them across
 * devices. Anonymous readers rely on localStorage alone — so this is a
 * best-effort sync, never a gate, and failures are swallowed.
 */
export async function syncThemeAction(theme: Theme): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;
  await updatePreferences(session.user.id, { theme }).catch(() => undefined);
}

export async function syncFontScaleAction(fontScalePercent: number): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;
  await updatePreferences(session.user.id, { fontScale: fontScalePercent }).catch(() => undefined);
}
