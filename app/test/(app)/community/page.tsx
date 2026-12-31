"use client";

import Link from "next/link";

import { personLink, PostCard } from "@/components/viewer/community/parts";
import { Art, Loaded, More } from "@/components/viewer/ui";
import { useFeed, useTracks } from "@/lib/viewer/community";
import { filmArt } from "@/lib/viewer/format";
import { useFilms, useWallet } from "@/lib/viewer/queries";

export default function CommunityPage() {
  const feed = useFeed();
  const myId = useWallet().data?.user;
  const tracks = useTracks();
  const films = useFilms().data ?? [];
  const artOf = (id: string, poster: string | null) => {
    const film = films.find((item) => item.id === id);
    return film ? filmArt(film) : poster;
  };
  return (
    <div className="page">
      <div className="mb-7 flex flex-wrap items-end gap-4">
        <div className="flex-[1_1_320px]">
          <h1 className="headline">Cinema, in conversation.</h1>
          <p className="mut mt-2 max-w-[480px]">Discover a film through someone else’s eyes. Add your own perspective.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {myId && <Link className="btn" href={personLink(myId)}>My posts</Link>}
          <Link className="btn main" href="/test/community/write">
            Write a post
          </Link>
        </div>
      </div>
      <div className="two-col side">
        <div className="min-w-0">
          <Loaded query={feed}>
            {() => (
              <div className="grid gap-4">
                {feed.items.map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
                {!feed.items.length && <p className="mut">No posts yet. Write the first one.</p>}
              </div>
            )}
          </Loaded>
          <More query={feed} />
        </div>
        <aside className="grid min-w-0 gap-7">
          <section>
            <h2 className="h3">Films you track</h2>
            <Loaded query={tracks}>
              {() =>
                tracks.items.length ? (
                  <>
                    {tracks.items.map(({ id, film }) => (
                      <Link key={id} className="row" href={`/test/films/${film.id}`}>
                        <Art src={artOf(film.id, film.poster_image)} className="thumb" />
                        <b className="break grow">{film.title}</b>
                      </Link>
                    ))}
                    <More query={tracks} />
                  </>
                ) : (
                  <p className="mut mt-1">Track a film from its page to follow its discussion here.</p>
                )
              }
            </Loaded>
          </section>
          <section>
            <h2 className="h3">House rules</h2>
            <p className="mut mt-1">Criticize the work without targeting people. Mark spoilers. Do not share piracy links.</p>
            <Link className="link" href="/test/community/guidelines">
              Read the guidelines
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
