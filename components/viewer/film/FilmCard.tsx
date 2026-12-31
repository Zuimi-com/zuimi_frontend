import Link from "next/link";

import { filmArt, filmGenres, filmLength, filmPrice, filmYear } from "@/lib/viewer/format";
import type { Film } from "@/lib/viewer/types";

import { Art } from "../ui";
import ShareFilm from "./ShareFilm";

export function FilmCard({ film, owned }: { film: Film; owned?: boolean }) {
  return (
    <article className="relative min-w-0">
      <Link href={`/test/films/${film.id}`} className="card">
        <Art src={filmArt(film)} />
        <span className="mt-2.5 flex items-baseline gap-2">
          <span className="grow font-semibold leading-snug break">{film.title}</span>
          <span className="whitespace-nowrap text-sm font-semibold" style={owned ? { color: "var(--good)" } : undefined}>
            {owned ? "Owned" : filmPrice(film)}
          </span>
        </span>
        <span className="mut small mt-0.5 block">{[filmGenres(film), filmYear(film)].filter(Boolean).join(" · ")}</span>
      </Link>
      <ShareFilm film={film} placement="card" />
    </article>
  );
}

export function Rail({ title, films, ownedIds }: { title: string; films: Film[]; ownedIds: Set<string> }) {
  if (!films.length) return null;
  return (
    <section className="mb-8">
      <h2 className="h2 px-[var(--pad)]">{title}</h2>
      <div className="rail">
        {films.map((film) => (
          <FilmCard key={film.id} film={film} owned={ownedIds.has(film.id)} />
        ))}
      </div>
    </section>
  );
}

export function FilmGrid({ films, ownedIds }: { films: Film[]; ownedIds: Set<string> }) {
  return (
    <div className="grid-films">
      {films.map((film) => (
        <FilmCard key={film.id} film={film} owned={ownedIds.has(film.id)} />
      ))}
    </div>
  );
}

export function FilmMeta({ film }: { film: Film }) {
  const facts = [filmYear(film), film.language, filmGenres(film)].filter(Boolean);
  return (
    <div className="meta">
      {film.rating && Number(film.rating) > 0 && <span style={{ color: "#ffb800" }}>★ {Number(film.rating).toFixed(1)}</span>}
      {film.duration > 0 && <span>{filmLength(film.duration)}</span>}
      {facts.map((fact) => (
        <span key={fact}>{fact}</span>
      ))}
    </div>
  );
}
