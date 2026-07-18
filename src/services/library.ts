import { db } from "@/lib/db";
import { storyCardSelect, type StoryCard } from "@/services/stories";

/**
 * The reader library — everything an (optional) account unlocks:
 * bookmarks, read-later, and reading history. All functions require an
 * authenticated userId; callers (server actions / pages) own that check.
 */

export interface LibraryState {
  bookmarked: boolean;
  readLater: boolean;
}

export async function getLibraryState(userId: string, storyId: string): Promise<LibraryState> {
  const key = { userId_storyId: { userId, storyId } };
  const [bookmark, readLater] = await Promise.all([
    db.bookmark.findUnique({ where: key }),
    db.readLaterItem.findUnique({ where: key }),
  ]);
  return { bookmarked: bookmark !== null, readLater: readLater !== null };
}

/** Returns the new state after toggling. */
export async function toggleBookmark(userId: string, storyId: string): Promise<boolean> {
  const key = { userId_storyId: { userId, storyId } };
  const existing = await db.bookmark.findUnique({ where: key });
  if (existing) {
    await db.bookmark.delete({ where: key });
    return false;
  }
  await db.bookmark.create({ data: { userId, storyId } });
  return true;
}

export async function toggleReadLater(userId: string, storyId: string): Promise<boolean> {
  const key = { userId_storyId: { userId, storyId } };
  const existing = await db.readLaterItem.findUnique({ where: key });
  if (existing) {
    await db.readLaterItem.delete({ where: key });
    return false;
  }
  await db.readLaterItem.create({ data: { userId, storyId } });
  return true;
}

export async function listBookmarks(userId: string): Promise<StoryCard[]> {
  const rows = await db.bookmark.findMany({
    where: { userId, story: { status: "PUBLISHED" } },
    orderBy: { createdAt: "desc" },
    include: { story: { select: storyCardSelect } },
  });
  return rows.map((row) => row.story);
}

export async function listReadLater(userId: string): Promise<StoryCard[]> {
  const rows = await db.readLaterItem.findMany({
    where: { userId, story: { status: "PUBLISHED" } },
    orderBy: { createdAt: "desc" },
    include: { story: { select: storyCardSelect } },
  });
  return rows.map((row) => row.story);
}

export interface HistoryEntry {
  story: StoryCard;
  lastReadAt: Date;
  readCount: number;
}

export async function listHistory(userId: string, limit = 50): Promise<HistoryEntry[]> {
  const rows = await db.readingHistoryEntry.findMany({
    where: { userId, story: { status: "PUBLISHED" } },
    orderBy: { lastReadAt: "desc" },
    take: limit,
    include: { story: { select: storyCardSelect } },
  });
  return rows.map((row) => ({
    story: row.story,
    lastReadAt: row.lastReadAt,
    readCount: row.readCount,
  }));
}

/** Idempotent per read: first read creates the entry, later reads bump it. */
export async function markRead(userId: string, storyId: string): Promise<void> {
  await db.readingHistoryEntry.upsert({
    where: { userId_storyId: { userId, storyId } },
    create: { userId, storyId },
    update: { lastReadAt: new Date(), readCount: { increment: 1 } },
  });
}

export async function clearHistory(userId: string): Promise<void> {
  await db.readingHistoryEntry.deleteMany({ where: { userId } });
}
