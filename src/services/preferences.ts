import type { Theme, UserPreference } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * Synced reader preferences (theme, reading size, default filters).
 * Anonymous readers get the same features via localStorage; signing in
 * simply makes them portable across devices.
 */

export function getPreferences(userId: string): Promise<UserPreference | null> {
  return db.userPreference.findUnique({ where: { userId } });
}

export interface PreferenceUpdate {
  theme?: Theme;
  fontScale?: number;
  defaultLocationId?: string | null;
  defaultCategoryId?: string | null;
}

export async function updatePreferences(
  userId: string,
  update: PreferenceUpdate,
): Promise<UserPreference> {
  const fontScale =
    update.fontScale === undefined
      ? undefined
      : Math.min(140, Math.max(85, Math.round(update.fontScale)));
  const data = { ...update, fontScale };
  return db.userPreference.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
}
