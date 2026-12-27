"use client";

import { Info, Play, Sun, Ticket } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import BuyDialog from "@/components/viewer/film/BuyDialog";
import { FilmMeta } from "@/components/viewer/film/FilmCard";
import TrailerDialog from "@/components/viewer/film/TrailerDialog";
import { Art } from "@/components/viewer/ui";
import { buyLabel, filmArt, filmGenres } from "@/lib/viewer/format";
import { useOwnedIds } from "@/lib/viewer/queries";
import type { Film } from "@/lib/viewer/types";

import "./spotlight.css";

function Headline({ film }: { film: Film }) {
  const genres = filmGenres(film);
  const style = /romance/i.test(genres) ? "lyric" : /thriller|action|crime/i.test(genres) ? "tall" : "gold";
  return (
    <h1 className={`marquee ${style}${film.title.length > 22 ? " long" : ""}`}>
      <Link href={`/test/films/${film.id}`}>{film.title}</Link>
    </h1>
  );
}

export default function Spotlight({ films }: { films: Film[] }) {
  const [selected, select] = useState<string>();
  const [dialog, show] = useState<{ kind: "buy" | "trailer"; film: Film } | null>(null);
  const ownership = useOwnedIds();
  const film = films.find(item => item.id === selected) ?? films[0];
  const owned = ownership.ids.has(film.id);
  const detail = `/test/films/${film.id}`;

  return (
    <>
      <section className="spotlight" aria-label="Featured films">
        <div className="backdrops" aria-hidden="true">
          {films.map(item => (
            <Art key={item.id} src={filmArt(item)} className={item.id === film.id ? "current" : ""} />
          ))}
        </div>
        <div className="billing">
          <span className="kicker"><Sun size={18} />Zuimi Spotlight</span>
          <div key={film.id} className="synopsis">
            <Headline film={film} />
            <FilmMeta film={film} />
            {film.description && <p>{film.description}</p>}
          </div>
          <div className="tickets">
            {!ownership.isSuccess || (owned && !film.watchable_on_web) ? (
              <Link className="primary" href={detail}><Info />Open film</Link>
            ) : owned ? (
              <Link className="primary" href={`/test/watch/${film.id}`}><Play fill="currentColor" />Watch now</Link>
            ) : (
              <button type="button" className="primary" onClick={() => show({ kind: "buy", film })}>
                <Ticket />{buyLabel(film)}
              </button>
            )}
            {film.trailer_url ? (
              <button type="button" onClick={() => show({ kind: "trailer", film })}>
                <Play fill="currentColor" />Watch trailer
              </button>
            ) : (
              <Link href={detail}><Info />Details</Link>
            )}
          </div>
        </div>
        {films.length > 1 && (
          <div className="reel" role="group" aria-label="Choose a featured film">
            {films.map(item => (
              <button
                type="button"
                key={item.id}
                aria-label={`Show ${item.title}`}
                aria-pressed={film.id === item.id}
                onClick={() => select(item.id)}
              >
                <Art src={filmArt(item)} />
              </button>
            ))}
          </div>
        )}
      </section>
      {dialog?.kind === "buy" && <BuyDialog film={dialog.film} onClose={() => show(null)} />}
      {dialog?.kind === "trailer" && <TrailerDialog film={dialog.film} onClose={() => show(null)} />}
    </>
  );
}
