"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";

import { FilmGrid } from "@/components/viewer/film/FilmCard";
import { Loaded } from "@/components/viewer/ui";
import { useFilms, useOwnedIds } from "@/lib/viewer/queries";
import { searchFilms } from "@/lib/viewer/search";
import type { Film } from "@/lib/viewer/types";

function Results({ films, query }: { films: Film[]; query: string }) {
  const { ids } = useOwnedIds();
  const router = useRouter();
  const params = useSearchParams();
  const genres = useMemo(
    () => [...new Set(films.flatMap((film) => film.genre_profiles_data.map((item) => item.name)))].sort(),
    [films],
  );
  const genre = genres.find(item => item === params.get("genre")) || "";
  const setGenre = (name: string) => {
    const next = new URLSearchParams(params);
    if (name) next.set("genre", name);
    else next.delete("genre");
    router.replace(`/test/discover?${next}`, { scroll: false });
  };
  const found = searchFilms(films, query).filter(
    (film) => !genre || film.genre_profiles_data.some((item) => item.name === genre),
  );
  return (
    <>
      <div className="chips mt-4" role="group" aria-label="Genre">
        {["", ...genres].map((name) => (
          <button key={name} type="button" className="chip" aria-pressed={genre === name} onClick={() => setGenre(name)}>
            {name || "All films"}
          </button>
        ))}
      </div>
      <p role="status" className="mut mb-3.5 mt-6 text-sm">
        {found.length} {found.length === 1 ? "film" : "films"}
        {query.trim() && ` for “${query.trim()}”`}
      </p>
      <FilmGrid films={found} ownedIds={ids} />
      {!found.length && (
        <p className="mut py-6">No films match your search. Try a title, a genre, a language or a cast member.</p>
      )}
    </>
  );
}

function Discover() {
  const router = useRouter();
  const films = useFilms();
  const params = useSearchParams();
  const fromUrl = params.get("q") ?? "";
  // The phone box keeps its own text; the desktop header writes to the address.
  const [typed, setTyped] = useState<string | null>(null);
  const query = typed ?? fromUrl;
  return (
    <div className="page">
      <h1 className="h1">Discover</h1>
      <label className="search only-phone mt-4 !min-h-12">
        <Search size={18} aria-hidden="true" />
        <span className="sr-only">Search films, genres, cast</span>
        <input
          type="search"
          className="!text-base"
          placeholder="Search films, genres, cast"
          value={query}
          onFocus={() => setTyped(query)}
          onBlur={() => setTyped(null)}
          onChange={(event) => {
            setTyped(event.target.value);
            const next = new URLSearchParams(params);
            next.set("q", event.target.value);
            router.replace(`/test/discover?${next}`, { scroll: false });
          }}
        />
      </label>
      <Loaded query={films}>{(items) => <Results films={items} query={query} />}</Loaded>
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense>
      <Discover />
    </Suspense>
  );
}
