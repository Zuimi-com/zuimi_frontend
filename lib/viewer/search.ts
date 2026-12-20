import { filmGenres } from "./format";
import type { Film } from "./types";

const plain = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Every word must appear somewhere in the film's title, genres, people or language. */
export function searchFilms(films: Film[], query: string) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return films;
  return films.filter((film) => {
    const text = plain(
      [
        film.title,
        filmGenres(film),
        film.language,
        film.director,
        film.cast,
        film.director_profile_data?.full_name,
        ...film.actors.map((actor) => actor.full_name),
      ].join(" "),
    );
    return words.every((word) => text.includes(word));
  });
}
