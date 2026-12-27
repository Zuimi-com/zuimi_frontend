"use client";

import { BadgeCheck, Heart, MessageSquare, Repeat2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useCommunityActions } from "@/lib/viewer/community";
import { timeAgo } from "@/lib/viewer/format";
import type { Author, Post, Target } from "@/lib/viewer/types";

import { Avatar } from "../ui";
import { SharePost } from "@/components/viewer/community/RepostButton";
import SourceCard from "./SourceCard";
import ContentMenu, { reportFailure } from "./ContentMenu";

const ROLE_LABELS: Record<string, string> = {
  actor: "Actor",
  director: "Director",
  producer: "Producer",
  studio: "Studio",
  industry: "Film industry",
};

export const personLink = (id: string) => `/test/community/people/${id}`;

export function AuthorName({ author }: { author: Author }) {
  return (
    <>
      <b className="break">{author.display_name}</b>
      {author.industry && (
        <span className="ml-1.5 inline-flex items-center gap-1 text-[13px]" style={{ color: "var(--link)" }}>
          <BadgeCheck size={15} aria-hidden="true" /> {ROLE_LABELS[author.industry.role] ?? "Verified"}
        </span>
      )}
    </>
  );
}

export function AuthorLine({ author, when }: { author: Author; when: string }) {
  return (
    <Link href={personLink(author.id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5">
      <Avatar name={author.display_name} src={author.avatar} />
      <span className="min-w-0">
        <AuthorName author={author} />
        <span className="mut small block">{timeAgo(when)}</span>
      </span>
    </Link>
  );
}

/** Fills at once and goes back if the server refuses. */
export function LikeButton({ target, liked, count }: { target: Target; liked: boolean; count: number }) {
  const { like } = useCommunityActions();
  const [local, setLocal] = useState({ liked, count });
  useEffect(() => setLocal({ liked, count }), [liked, count]);
  return (
    <button
      type="button"
      className="btn sm quiet num"
      aria-pressed={local.liked}
      aria-label={`Like, ${local.count}`}
      disabled={like.isPending}
      onClick={() => {
        const on = !local.liked;
        setLocal({ liked: on, count: Math.max(0, local.count + (on ? 1 : -1)) });
        like.mutate(
          { target, on },
          {
            onError: (error) => {
              setLocal({ liked, count });
              reportFailure(error);
            },
          },
        );
      }}
    >
      <Heart size={20} fill={local.liked ? "#f12f7a" : "none"} color={local.liked ? "#f12f7a" : "currentColor"} />
      {local.count}
    </button>
  );
}

export function PostCard({ post, showFilm = true }: { post: Post; showFilm?: boolean }) {
  return (
    <article className="panel">
      <div className="flex items-center gap-3">
        <AuthorLine author={post.author} when={post.created_at} />
        <ContentMenu editable={!post.is_repost} author={post.author} target={{ kind: "post", id: post.id }} />
      </div>
      <Link href={`/test/community/posts/${post.id}`} className="mt-2.5 block">
        {post.source && (
          <span className="mut mb-1 flex items-center gap-2 text-sm">
            <Repeat2 size={16} />{post.is_repost ? "Reposted" : "Quoted"}
          </span>
        )}
        {post.concealed ? (
          <>
            <span className="block text-[19px] font-bold leading-snug">Spoilers for {post.film.title}</span>
            <span className="mut mt-1.5 block">Open the post to read it.</span>
          </>
        ) : post.is_repost ? null : (
          <>
            {post.title && <span className="break block text-[19px] font-bold leading-snug">{post.title}</span>}
            <span className="mut break mt-1.5 line-clamp-3">{post.body}</span>
          </>
        )}
      </Link>
      {post.source && !post.concealed && <SourceCard film={post.film} source={post.source} />}
      <div className="-mb-2 -ml-3 mt-2.5 flex flex-wrap items-center gap-0.5">
        <SharePost post={post} />
        <LikeButton target={{ kind: "post", id: post.id }} liked={post.liked} count={post.reaction_count} />
        <Link href={`/test/community/posts/${post.id}`} className="btn sm quiet num" aria-label={`Comments, ${post.reply_count}`}>
          <MessageSquare size={20} /> {post.reply_count}
        </Link>
        {showFilm && (
          <Link href={`/test/films/${post.film.id}`} className="mut ml-auto flex min-h-11 items-center text-sm font-semibold hover:underline">
            {post.film.title}
          </Link>
        )}
      </div>
    </article>
  );
}
