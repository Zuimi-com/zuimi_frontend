import Link from "next/link";

import type { Post, SourcePreview } from "@/lib/viewer/types";

import { Art, Avatar } from "../ui";

export type FilmSummary = Post["film"];

export default function SourceCard({ source, film, preview = false }: {
  source: SourcePreview; film?: FilmSummary; preview?: boolean;
}) {
  if ("unavailable" in source) {
    return <p className="note mut my-3 text-sm">The original is no longer available.</p>;
  }
  const isFilm = source.kind === "film";
  const href = isFilm ? `/test/films/${source.id}` : `/test/community/${source.kind}s/${source.id}`;
  const content = isFilm ? (
    <div className="flex items-center gap-4">
      <Art src={film?.poster_image} className="h-24 w-16 shrink-0 rounded-md" />
      <div className="break">
        <span className="mut small block">Film on Zuimi</span>
        <strong className="text-lg">{film?.title}</strong>
      </div>
    </div>
  ) : (
    <>
      <div className="flex items-center gap-2 text-sm">
        <Avatar name={source.author.display_name} src={source.author.avatar} size={26} />
        <b className="break">{source.author.display_name}</b>
        <span className="mut ml-auto">{source.kind === "comment" ? "Comment" : "Post"}</span>
      </div>
      {source.concealed ? <p className="mut mt-2">Contains spoilers{film && ` for ${film.title}`}</p> : (
        <>
          {source.title && <strong className="break mt-2 block">{source.title}</strong>}
          <p className="break mt-2 line-clamp-4 whitespace-pre-line">{source.body}</p>
        </>
      )}
      {film && <p className="mut small break mt-2">{film.title}</p>}
    </>
  );
  const style = "my-3 block rounded-2xl border border-[var(--line2)] p-3.5";
  return preview ? <div className={style}>{content}</div> : (
    <Link href={href} className={style + " transition-colors hover:bg-[var(--s2)]"}>{content}</Link>
  );
}
