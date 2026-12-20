"use client";

import Link from "next/link";
import { useState } from "react";

import { FilmCard, FilmGrid } from "@/components/viewer/film/FilmCard";
import PlaylistDialog from "@/components/viewer/film/PlaylistDialog";
import { Avatar, Loaded } from "@/components/viewer/ui";
import { tokens } from "@/lib/viewer/format";
import { useFilms, useLibrary, useOwnedIds, useProfile, useWallet } from "@/lib/viewer/queries";
import type { Film } from "@/lib/viewer/types";

const TABS = { films: "My films", favourites: "Favourites", playlists: "Playlists" } as const;
type Tab = keyof typeof TABS;

function Playlists({ films }: { films: Map<string, Film> }) {
  const library = useLibrary();
  const { ids } = useOwnedIds();
  const [creating, setCreating] = useState(false);
  return (
    <>
      <button type="button" className="btn sm mb-6" onClick={() => setCreating(true)}>
        New playlist
      </button>
      <Loaded query={library}>
        {({ playlists }) =>
          playlists.length ? (
            <div className="grid gap-8">
              {playlists.map((playlist) => {
                const items = playlist.movie_ids.map((id) => films.get(id)).filter((film) => film !== undefined);
                return (
                  <section key={playlist.id}>
                    <h2 className="h3">
                      <Link className="inline-flex min-h-11 items-center gap-2 hover:underline" href={`/test/me/playlists/${playlist.id}`}>
                        <span className="break">{playlist.name}</span> <span className="mut font-normal">{items.length}</span>
                      </Link>
                    </h2>
                    {items.length ? (
                      <div className="rail !px-0">
                        {items.map((film) => (
                          <FilmCard key={film.id} film={film} owned={ids.has(film.id)} />
                        ))}
                      </div>
                    ) : (
                      <p className="mut">Nothing in it yet. Open a film and choose Playlist to add it.</p>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <p className="mut">You have no playlists yet.</p>
          )
        }
      </Loaded>
      {creating && <PlaylistDialog onClose={() => setCreating(false)} />}
    </>
  );
}

function Grid({ films, ownedIds, empty }: { films: Film[]; ownedIds: Set<string>; empty: string }) {
  if (films.length) return <FilmGrid films={films} ownedIds={ownedIds} />;
  return (
    <>
      <p className="mut">{empty}</p>
      <Link className="btn sm mt-4" href="/test/discover">
        Find a film
      </Link>
    </>
  );
}

export default function LibraryPage() {
  const profile = useProfile().data;
  const wallet = useWallet().data;
  const films = useFilms();
  const owned = useOwnedIds();
  const library = useLibrary();
  const [tab, setTab] = useState<Tab>("films");
  const name = profile?.full_name || profile?.user_name || "Your library";
  const byId = new Map(films.data?.map((film) => [film.id, film]));
  const pick = (ids: Iterable<string>) => [...ids].map((id) => byId.get(id)).filter((film) => film !== undefined);

  return (
    <div className="page">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={name} src={profile?.profile_picture} size={72} />
        <div className="grow basis-44">
          <h1 className="h1 break">{name}</h1>
          {profile?.user_name && <p className="mut">@{profile.user_name}</p>}
        </div>
        <div className="flex flex-wrap gap-2.5">
          {wallet && (
            <Link className="btn sm" href={`/test/community/people/${wallet.user}`}>
              Community profile
            </Link>
          )}
          <Link className="btn sm" href="/test/settings">
            Settings
          </Link>
        </div>
      </div>
      <div className="only-phone mt-4 grid grid-cols-2 gap-2.5">
        <Link className="btn num" href="/test/wallet">
          Wallet{wallet && ` ${tokens(wallet.balance)}`}
        </Link>
        <Link className="btn" href="/test/community">
          Community
        </Link>
      </div>

      <div role="tablist" aria-label="Library" className="tablist mb-6 mt-7">
        {(Object.keys(TABS) as Tab[]).map((key) => (
          <button key={key} type="button" role="tab" className="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
            {TABS[key]}
          </button>
        ))}
      </div>
      <Loaded query={films}>
        {() =>
          tab === "playlists" ? (
            <Playlists films={byId} />
          ) : tab === "favourites" ? (
            <Loaded query={library}>
              {() => <Grid films={pick(library.savedIds)} ownedIds={owned.ids} empty="Films you add to favourites show up here and in the app." />}
            </Loaded>
          ) : (
            <Loaded query={owned}>
              {() => <Grid films={pick(owned.ids)} ownedIds={owned.ids} empty="Films you buy, or are given, show up here and in the app." />}
            </Loaded>
          )
        }
      </Loaded>
    </div>
  );
}
