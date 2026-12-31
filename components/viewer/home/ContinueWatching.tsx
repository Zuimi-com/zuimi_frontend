"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import ShareFilm from "@/components/viewer/film/ShareFilm";
import { Art } from "@/components/viewer/ui";
import { filmArt } from "@/lib/viewer/format";
import { useWallet } from "@/lib/viewer/queries";
import { recentFilms, type RecentFilm } from "@/lib/viewer/recent";
import type { Film } from "@/lib/viewer/types";

import { Shelf } from "./Shelf";

export default function ContinueWatching({ films, ownedIds }: { films: Film[]; ownedIds: Set<string> }) {
  const owner = useWallet().data?.user;
  const [recent, setRecent] = useState<{ owner?: string; items: RecentFilm[] }>();
  useEffect(() => {
    const sync = () => setRecent({ owner, items: recentFilms(owner) });
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [owner]);

  if (!owner || recent?.owner !== owner) return null;
  const cards = recent.items.map(({ id, seconds, duration }) => {
    const film = films.find(item => item.id === id);
    if (!film?.watchable_on_web || !ownedIds.has(id)) return null;
    const remaining = Math.ceil((duration - seconds) / 60);
    return (
      <article key={id}>
        <Link href={`/test/watch/${id}`} className="resume-card relative block"
          aria-label={`Resume ${film.title}, ${remaining} min left`}>
          <Art src={filmArt(film)} />
          <div className="resume-caption">
            <Play size={36} fill="currentColor" />
            <div className="min-w-0">
              <h3 className="truncate">{film.title}</h3>
              <span>{remaining} min left</span>
            </div>
          </div>
          <div className="elapsed"><div style={{ width: `${100 * seconds / duration}%` }} /></div>
        </Link>
        <ShareFilm film={film} placement="card" />
      </article>
    );
  }).filter(Boolean);
  return cards.length ? <Shelf title="Continue watching" wide>{cards}</Shelf> : null;
}
