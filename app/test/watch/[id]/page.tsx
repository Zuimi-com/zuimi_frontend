"use client";

import { ChevronLeft, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import Thread from "@/components/viewer/community/Thread";
import ShareFilm from "@/components/viewer/film/ShareFilm";
import Player from "@/components/viewer/player/Player";
import { Loaded } from "@/components/viewer/ui";
import { useFilm } from "@/lib/viewer/queries";

export default function WatchPage() {
  const { id } = useParams<{ id: string }>();
  const film = useFilm(id);
  const [comments, setComments] = useState(true);

  if (!film.data) {
    return (
      <main className="page">
        <Loaded query={film}>{() => null}</Loaded>
      </main>
    );
  }
  return (
    <main className="watch">
      <Player
        film={film.data}
        bar={
          <div className="flex min-h-16 items-center gap-3 px-3">
            <Link href={`/test/films/${id}`} replace className="icon" aria-label="Leave the player">
              <ChevronLeft size={22} />
            </Link>
            <h1 className="grow truncate text-[17px]">{film.data.title}</h1>
            <ShareFilm film={film.data} placement="player" />
            <button type="button" className="btn sm glass only-wide" aria-pressed={comments} onClick={() => setComments(!comments)}>
              <MessageSquare size={18} /> {comments ? "Hide comments" : "Show comments"}
            </button>
          </div>
        }
      />
      <aside className={`comments ${comments ? "" : "only-phone"}`} aria-label="Comments">
        <h2 className="h2">Comments</h2>
        <p className="mut">Share what stood out without leaving the film.</p>
        <Thread film={id} />
      </aside>
    </main>
  );
}
