// Lightweight read-state helpers for the "What's New" bell. Kept apart from
// releaseNotes.ts (40 kB of prose) so the bell/footer in every screen don't
// pull the whole archive into the main bundle; the archive loads only when
// a What's New modal opens.
//
// LATEST_RELEASE_ID MUST equal RELEASE_NOTES[0].id — tests/releaseNotes
// fails the build if they drift. Bump it whenever you add a release note.

export const LAST_SEEN_KEY = 'ledgerx:lastSeenReleaseId';
export const LATEST_RELEASE_ID = 'v13.24';

/** Returns the highest (newest) release id. */
export function latestReleaseId(): string | null {
  return LATEST_RELEASE_ID || null;
}

/** Reads the last-seen id from localStorage. Safe in SSR / no-storage contexts. */
export function getLastSeenReleaseId(): string | null {
  try {
    return window.localStorage.getItem(LAST_SEEN_KEY);
  } catch {
    return null;
  }
}

/** Writes the last-seen id. Safe to call when storage is unavailable. */
export function setLastSeenReleaseId(id: string): void {
  try {
    window.localStorage.setItem(LAST_SEEN_KEY, id);
  } catch {
    /* no-op */
  }
}

/** True when there's at least one release the user hasn't seen yet. */
export function hasUnreadReleases(): boolean {
  const latest = latestReleaseId();
  if (!latest) return false;
  return getLastSeenReleaseId() !== latest;
}
