import type { Film } from "./types";

export const filmYear = (film: Film) => film.release_date.slice(0, 4);

export const filmGenres = (film: Film) =>
  film.genre_profiles_data.map((genre) => genre.name).join(", ") || film.genre || "";

export function filmLength(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours}h`, (minutes % 60 || !hours) && `${minutes % 60}m`].filter(Boolean).join(" ");
}

/** Wide artwork when there is some, otherwise the poster. */
export const filmArt = (film: Film) => film.wide_image || film.poster_image;

export function tokens(amount: string | number) {
  const value = Number(amount) || 0;
  return `Ƶ${value.toLocaleString("en-NG", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export const filmPrice = (film: Film) => (Number(film.price) > 0 ? tokens(film.price) : "Free");
export const buyLabel = (film: Film) => (Number(film.price) > 0 ? `Buy for ${tokens(film.price)}` : "Get for free");

export const naira = (amount: number) =>
  `₦${amount.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function clock(seconds: number) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
  const pad = (value: number) => String(value).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function timeAgo(iso: string, now = Date.now()) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("") || "Z";

/** Only pages of this site may be used as a place to return to. */
export const safeNext = (value: string | null | undefined) =>
  value && /^\/test(\/(?!\/)[^\\]*)?(\?[^\\]*)?$/.test(value) ? value : "/test";
