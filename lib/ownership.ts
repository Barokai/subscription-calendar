interface Owned {
  userId: string;
}

/** Entries of others are shown, but read-only. So is everything while the user is unknown (null). */
export function isOwnEntry(entry: Owned, currentUserId: string | null): boolean {
  return currentUserId !== null && entry.userId === currentUserId;
}

export function getOwnEntries<T extends Owned>(entries: T[], currentUserId: string | null): T[] {
  return entries.filter((entry) => isOwnEntry(entry, currentUserId));
}
