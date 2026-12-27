"use client";

import Spotlight from "@/components/viewer/home/Spotlight";
import { useMemo } from "react";

import { Rail } from "@/components/viewer/film/FilmCard";
import { Loaded } from "@/components/viewer/ui";
import { useFilms, useLibrary, useOwnedIds, useRecommended } from "@/lib/viewer/queries";
import type { Film } from "@/lib/viewer/types";

const HERO_FILMS = 4;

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
      <Spotlight films={(recommended.length ? recommended : films).slice(0, HERO_FILMS)} />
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
