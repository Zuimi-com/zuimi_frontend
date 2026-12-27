/** A bounded index for the home shelf. Only the stream service decides where playback starts. */
export type RecentFilm = { id: string; seconds: number; duration: number };
const key = (account: string) => "zuimi:recent:" + account;
const limit = 20;
export const FINISHED_AT = .95;

function unfinished(item: RecentFilm) {
  return typeof item?.id === "string" && Number.isFinite(item.duration) && item.duration > 0
    && Number.isFinite(item.seconds) && item.seconds > 0 && item.seconds < item.duration * FINISHED_AT;
}

export function recentFilms(account?: string): RecentFilm[] {
  if (!account) return [];
  try {
    const stored = JSON.parse(localStorage.getItem(key(account)) || "[]");
    return Array.isArray(stored) ? stored.filter(unfinished).slice(0, limit) : [];
  } catch {
    return [];
  }
}

export function recordViewing(account: string | undefined, item: RecentFilm) {
  if (!account || !Number.isFinite(item.duration) || item.duration <= 0 || !Number.isFinite(item.seconds)) return;
  const items = recentFilms(account).filter(entry => entry.id !== item.id);
  if (unfinished(item)) items.unshift(item);
  try {
    localStorage.setItem(key(account), JSON.stringify(items.slice(0, limit)));
  } catch {
    // Storage restrictions must never interrupt playback or the server progress request.
  }
}
