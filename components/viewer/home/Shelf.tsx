"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { ReactNode, useEffect, useRef, useState } from "react";

import ShareFilm from "@/components/viewer/film/ShareFilm";
import SaveFilm from "@/components/viewer/film/SaveFilm";
import { Art } from "@/components/viewer/ui";
import { filmGenres, filmLength, filmPrice } from "@/lib/viewer/format";
import type { Film } from "@/lib/viewer/types";

import "./shelf.css";

export function Shelf({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  const row = useRef<HTMLDivElement>(null);
  const [before, setBefore] = useState(false);
  const [after, setAfter] = useState(false);
  useEffect(() => {
    const el = row.current!;
    const update = () => {
      setBefore(el.scrollLeft > 1);
      setAfter(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    };
    const observer = new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, [children]);

  const move = (direction: number) => {
    const el = row.current!;
    el.scrollBy({ left: direction * el.clientWidth * .9, behavior: "auto" });
  };

  return (
    <section className="shelf" aria-label={title}>
      <div className="shelf-head">
        <h2>{title}</h2>
        {(before || after) && (
          <>
            <button type="button" disabled={!before} aria-label={`Previous in ${title}`} onClick={() => move(-1)}><ChevronLeft /></button>
            <button type="button" disabled={!after} aria-label={`Next in ${title}`} onClick={() => move(1)}><ChevronRight /></button>
          </>
        )}
      </div>
      <div className={wide ? "strip landscape" : "strip"} ref={row}>{children}</div>
    </section>
  );
}

export function PosterShelf({ title, films, ownedIds }: { title: string; films: Film[]; ownedIds: Set<string> }) {
  if (!films.length) return null;
  return (
    <Shelf title={title}>
      {films.map(film => (
        <article className="print-card" key={film.id}>
          <Link href={`/test/films/${film.id}`}>
            <Art src={film.poster_image || film.wide_image} />
            <span className="price">{ownedIds.has(film.id) ? "Owned" : filmPrice(film)}</span>
            <h3>{film.title}</h3>
            <span className="mut small">{[filmGenres(film), film.duration && filmLength(film.duration)].filter(Boolean).join(" · ")}</span>
          </Link>
          <SaveFilm film={film} />
          <ShareFilm film={film} placement="card" />
        </article>
      ))}
    </Shelf>
  );
}
