"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { PostCard } from "@/components/viewer/community/parts";
import Thread from "@/components/viewer/community/Thread";
import BuyDialog from "@/components/viewer/film/BuyDialog";
import FilmActions from "@/components/viewer/film/FilmActions";
import { FilmMeta, Rail } from "@/components/viewer/film/FilmCard";
import TrailerDialog from "@/components/viewer/film/TrailerDialog";
import { Art, Avatar, Loaded, More } from "@/components/viewer/ui";
import { usePostsBy } from "@/lib/viewer/community";
import { filmArt, tokens } from "@/lib/viewer/format";
import { useFilm, useFilms, useOwnedIds } from "@/lib/viewer/queries";
import type { Film } from "@/lib/viewer/types";

function castAndCrew(film: Film) {
  const people = film.actors.map((person) => ({ ...person, role: "Cast" }));
  if (film.director_profile_data) people.push({ ...film.director_profile_data, role: "Director" });
  if (people.length) return people;
  // Older films only have names typed in by hand.
  const names = (text: string | null, role: string) =>
    (text ?? "")
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean)
      .map((name) => ({ id: `${role}-${name}`, full_name: name, profile_image: null, role }));
  return [...names(film.cast, "Cast"), ...names(film.director, "Director")];
}

function Discussion({ film }: { film: Film }) {
  const [tab, setTab] = useState<"comments" | "posts">("comments");
  const posts = usePostsBy("film", film.id);
  return (
    <section>
      <div role="tablist" aria-label="Discussion" className="tablist mb-5">
        {(["comments", "posts"] as const).map((name) => (
          <button key={name} type="button" role="tab" className="tab" aria-selected={tab === name} onClick={() => setTab(name)}>
            {name === "comments" ? "Comments" : "Posts"}
          </button>
        ))}
      </div>
      {tab === "comments" ? (
        <Thread film={film.id} />
      ) : (
        <>
          <Link className="btn sm mb-5" href={`/test/community/write?film=${film.id}`}>
            Write a post
          </Link>
          <Loaded query={posts}>
            {() => (
              <div className="grid gap-4">
                {posts.items.map((post) => (
                  <PostCard key={post.id} post={post} showFilm={false} />
                ))}
                {!posts.items.length && <p className="mut">No posts about this film yet.</p>}
              </div>
            )}
          </Loaded>
          <More query={posts} />
        </>
      )}
    </section>
  );
}

function FilmDetails({ film }: { film: Film }) {
  const router = useRouter();
  const wantsToBuy = useSearchParams().get("buy") === "1";
  const owned = useOwnedIds();
  const films = useFilms().data ?? [];
  const [buying, setBuying] = useState(false);
  const [trailer, setTrailer] = useState(false);
  const isOwned = owned.ids.has(film.id);

  // "Buy" links from other pages open the dialog once, then tidy the address.
  useEffect(() => {
    if (!wantsToBuy || !owned.isSuccess) return;
    if (!isOwned) setBuying(true);
    router.replace(`/test/films/${film.id}`, { scroll: false });
  }, [wantsToBuy, owned.isSuccess, isOwned, film.id, router]);

  const people = castAndCrew(film);
  const genres = new Set(film.genre_profiles_data.map((genre) => genre.id));
  const similar = films
    .filter((item) => item.id !== film.id && item.genre_profiles_data.some((genre) => genres.has(genre.id)))
    .slice(0, 12);

  return (
    <>
      <section className="hero on-dark">
        <Art src={filmArt(film)} />
        <div className="shade" />
        <div className="text">
          <div className="max-w-[640px]">
            <h1 className="display break mb-2.5">{film.title}</h1>
            <FilmMeta film={film} />
            <div className="mt-5 flex flex-wrap gap-3">
              {owned.isPending ? (
                <button type="button" className="btn main" disabled>
                  Loading…
                </button>
              ) : !isOwned ? (
                <button type="button" className="btn main" onClick={() => setBuying(true)}>
                  {Number(film.price) > 0 ? `Buy for ${tokens(film.price)}` : "Get for free"}
                </button>
              ) : film.watchable_on_web ? (
                <Link className="btn main" href={`/test/watch/${film.id}`}>
                  <Play size={18} fill="currentColor" /> Watch now
                </Link>
              ) : (
                <button type="button" className="btn glass" disabled>
                  Not available on the web yet
                </button>
              )}
              {film.trailer_url && (
                <button type="button" className="btn glass" onClick={() => setTrailer(true)}>
                  Watch trailer
                </button>
              )}
            </div>
            {isOwned && !film.watchable_on_web && (
              <p className="mt-3 text-[#e6e6e6]">You own this film. Watch it in the Zuimi app on your phone for now.</p>
            )}
          </div>
        </div>
      </section>

      <div className="page stack" style={{ gap: 40 }}>
        <FilmActions film={film} />
        <div className="two-col side">
          <div className="grid gap-10">
            {film.description && (
              <section>
                <h2 className="h2 mb-2.5">About this film</h2>
                <p className="break max-w-[68ch] whitespace-pre-line text-base">{film.description}</p>
              </section>
            )}
            <Discussion film={film} />
          </div>
          {people.length > 0 && (
            <section className="max-[979px]:order-first">
              <h2 className="h2 mb-2">Cast and crew</h2>
              <ul>
                {people.map((person) => (
                  <li key={`${person.role}-${person.id}`} className="row">
                    <Avatar name={person.full_name} src={person.profile_image} size={44} />
                    <span className="min-w-0">
                      <b className="break block">{person.full_name}</b>
                      <span className="mut small">{person.role}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
      <Rail title="Similar films" films={similar} ownedIds={owned.ids} />

      {trailer && <TrailerDialog film={film} onClose={() => setTrailer(false)} />}
      {buying && <BuyDialog film={film} onClose={() => setBuying(false)} />}
    </>
  );
}

export default function FilmPage() {
  const { id } = useParams<{ id: string }>();
  const film = useFilm(id);
  if (!film.data) {
    return (
      <div className="page">
        <Loaded query={film}>{() => null}</Loaded>
      </div>
    );
  }
  return (
    <Suspense>
      <FilmDetails key={id} film={film.data} />
    </Suspense>
  );
}
