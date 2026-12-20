"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { FilmMeta, Rail } from "@/components/viewer/film/FilmCard";
import { Art, Loaded } from "@/components/viewer/ui";
import { filmArt, tokens } from "@/lib/viewer/format";
import { useFilms, useLibrary, useOwnedIds, useRecommended } from "@/lib/viewer/queries";
import type { Film } from "@/lib/viewer/types";

const HERO_FILMS = 5;

function Hero({ films, ownedIds }: { films: Film[]; ownedIds: Set<string> }) {
  const [index, setIndex] = useState(0);
  const film = films[Math.min(index, films.length - 1)];
  const owned = ownedIds.has(film.id);
  return (
    <section className="hero on-dark" aria-label="Recommended for you">
      <Art src={filmArt(film)} />
      <div className="shade" />
      <div className="text flex flex-wrap items-end gap-6">
        <div className="max-w-[620px] flex-[1_1_300px]">
          <h1 className="display mb-2.5">{film.title}</h1>
          <FilmMeta film={film} />
          {film.description && <p className="only-wide mt-3 line-clamp-3 max-w-[520px] text-base text-[#e6e6e6]">{film.description}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            {owned && film.watchable_on_web ? (
              <Link className="btn main" href={`/test/watch/${film.id}`}>
                Watch now
              </Link>
            ) : (
              <Link className="btn main" href={`/test/films/${film.id}${owned ? "" : "?buy=1"}`}>
                {owned ? "Open film" : `Buy for ${tokens(film.price)}`}
              </Link>
            )}
            <Link className="btn glass" href={`/test/films/${film.id}`}>
              Details
            </Link>
          </div>
        </div>
        {films.length > 1 && (
          <div className="ml-auto flex gap-0.5">
            {films.map((item, position) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Show ${item.title}`}
                aria-pressed={item.id === film.id}
                className="grid h-11 w-9 place-items-center"
                onClick={() => setIndex(position)}
              >
                <span className="block h-1 w-[26px] rounded-sm" style={{ background: item.id === film.id ? "#fff" : "rgba(255,255,255,.4)" }} />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Rails({ films }: { films: Film[] }) {
  const { ids } = useOwnedIds();
  const { savedIds } = useLibrary();
  const recommended = useRecommended().data ?? films;

  const genres = useMemo(() => {
    const groups = new Map<string, Film[]>();
    for (const film of films) {
      for (const genre of film.genre_profiles_data) groups.set(genre.name, [...(groups.get(genre.name) ?? []), film]);
    }
    return [...groups].filter(([, items]) => items.length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 5);
  }, [films]);
  const newest = useMemo(() => [...films].sort((a, b) => b.release_date.localeCompare(a.release_date)).slice(0, 12), [films]);

  if (!films.length) return <p className="page mut">Films are on their way. Check back soon.</p>;
  return (
    <>
      <Hero films={(recommended.length ? recommended : films).slice(0, HERO_FILMS)} ownedIds={ids} />
      <div className="pb-[var(--gap)] pt-7">
        <Rail title="My Movies" films={films.filter((film) => ids.has(film.id))} ownedIds={ids} />
        <Rail title="Recommended for you" films={recommended.slice(0, 12)} ownedIds={ids} />
        <Rail title="New on Zuimi" films={newest} ownedIds={ids} />
        <Rail title="Your favourites" films={films.filter((film) => savedIds.has(film.id))} ownedIds={ids} />
        {genres.map(([name, items]) => (
          <Rail key={name} title={name} films={items.slice(0, 12)} ownedIds={ids} />
        ))}
      </div>
    </>
  );
}

export default function HomePage() {
  const films = useFilms();
  if (films.data) return <Rails films={films.data} />;
  return (
    <div className="page">
      <Loaded query={films}>{() => null}</Loaded>
    </div>
  );
}
