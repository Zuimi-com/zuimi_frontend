"use client";

import { Info, Pause, Play, Sun, Ticket } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import BuyDialog from "@/components/viewer/film/BuyDialog";
import { FilmMeta } from "@/components/viewer/film/FilmCard";
import ShareFilm from "@/components/viewer/film/ShareFilm";
import SaveFilm from "@/components/viewer/film/SaveFilm";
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
  // A late recommendations response must not replace an open quote or its draft.
  const [sharing, setSharing] = useState<Film | null>(null);
  const film = sharing ?? films.find(item => item.id === selected) ?? films[0];
  const root = useRef<HTMLElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [paused, pause] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [reduced, reduce] = useState(false);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const preferences = () => reduce(motion.matches);
    const visibility = () => setHidden(document.hidden);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(root.current!);
    preferences();
    visibility();
    motion.addEventListener("change", preferences);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", preferences);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  const advance = (by: number) => {
    const index = films.indexOf(film);
    select(films[(index + by + films.length) % films.length].id);
  };
  const playing = visible && !hidden && !paused && !sharing && !dialog && !reduced;
  const owned = ownership.ids.has(film.id);
  const detail = `/test/films/${film.id}`;

  return (
    <>
      <section
        ref={root}
        className="spotlight"
        aria-label="Featured films"
        data-playing={playing}
        onKeyDown={event => {
          if (sharing) return;
          if (event.key === "ArrowRight") advance(1);
          if (event.key === "ArrowLeft") advance(-1);
        }}
        onTouchStart={({ touches }) => {
          start.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
        }}
        onTouchEnd={({ changedTouches }) => {
          if (sharing || !start.current) return;
          const dx = changedTouches[0].clientX - start.current.x;
          const dy = changedTouches[0].clientY - start.current.y;
          start.current = null;
          if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5)) advance(dx < 0 ? 1 : -1);
        }}
      >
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
              <button type="button" aria-label="Watch trailer" onClick={() => show({ kind: "trailer", film })}>
                <Play fill="currentColor" /><span className="trailer-label">Watch trailer</span><span className="short-label">Trailer</span>
              </button>
            ) : (
              <Link href={detail}><Info />Details</Link>
            )}
            <SaveFilm key={film.id} film={film} />
            <ShareFilm film={film} placement="spotlight" onOpenChange={open => setSharing(open ? film : null)} />
          </div>
        </div>
        {films.length > 1 && (
          <div className="reel" role="group" aria-label="Choose a featured film">
            {!reduced && (
              <button className="pause-reel" type="button" aria-label={paused ? "Play slideshow" : "Pause slideshow"}
                onClick={() => pause(!paused)}>
                {paused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
              </button>
            )}
            {films.map(item => (
              <button
                type="button"
                key={item.id}
                aria-label={`Show ${item.title}`}
                aria-pressed={film.id === item.id}
                onClick={() => select(item.id)}
              >
                <Art src={filmArt(item)} />
                {item.id === film.id && !reduced && (
                  <span className="reel-time" onAnimationEnd={() => advance(1)} />
                )}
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
