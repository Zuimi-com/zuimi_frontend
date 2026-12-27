"use client";

import Link from "next/link";
import { useMemo } from "react";

import CommunityPick from "@/components/viewer/home/CommunityPick";
import ContinueWatching from "@/components/viewer/home/ContinueWatching";
import { PosterShelf } from "@/components/viewer/home/Shelf";
import Spotlight from "@/components/viewer/home/Spotlight";
import { Loaded } from "@/components/viewer/ui";
import { useFilms, useLibrary, useOwnedIds, useRecommended } from "@/lib/viewer/queries";
import type { Film } from "@/lib/viewer/types";

const HERO_FILMS = 4;

function Rails({ films }: { films: Film[] }) {
  const { ids } = useOwnedIds();
  const { savedIds } = useLibrary();
  const recommended = useRecommended().data ?? [];

  const genres = useMemo(() => [...new Set(films.flatMap(film =>
    film.genre_profiles_data.map(genre => genre.name),
  ))].sort(), [films]);
  const newest = useMemo(() => [...films].sort((a, b) => b.release_date.localeCompare(a.release_date)).slice(0, 12), [films]);

  if (!films.length) return <p className="page mut">Films are on their way. Check back soon.</p>;
  return (
    <>
      <Spotlight films={(recommended.length ? recommended : films).slice(0, HERO_FILMS)} />
      <div className="pb-[var(--gap)]">
        <ContinueWatching films={films} ownedIds={ids} />
        <PosterShelf title="My Movies" films={films.filter((film) => ids.has(film.id))} ownedIds={ids} />
        <PosterShelf title="New on Zuimi" films={newest} ownedIds={ids} />
        <CommunityPick films={films} />
        <PosterShelf title="Your favourites" films={films.filter((film) => savedIds.has(film.id))} ownedIds={ids} />
        {recommended.some(film => !newest.some(item => item.id === film.id)) && (
          <PosterShelf title="Recommended for you" films={recommended.slice(0, 12)} ownedIds={ids} />
        )}
        {genres.length > 0 && (
          <section className="px-[var(--pad)]" aria-label="Browse by genre">
            <h2 className="h2 mb-4">Browse by genre</h2>
            <div className="flex flex-wrap gap-2">
              {genres.map(name => (
                <Link key={name} href={`/test/discover?genre=${encodeURIComponent(name)}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-[var(--line2)] px-5 hover:bg-[var(--s2)]">
                  {name}
                </Link>
              ))}
            </div>
          </section>
        )}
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
