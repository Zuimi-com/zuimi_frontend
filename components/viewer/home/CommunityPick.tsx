"use client";

import { MessagesSquare } from "lucide-react";
import Link from "next/link";

import { Art } from "@/components/viewer/ui";
import { useFeed } from "@/lib/viewer/community";
import { filmArt } from "@/lib/viewer/format";
import type { Film } from "@/lib/viewer/types";

export default function CommunityPick({ films }: { films: Film[] }) {
  const { items } = useFeed();
  const eligible = items.filter(post =>
    !post.is_repost && !post.spoiler && !post.concealed && (post.title || post.body) && films.some(film => film.id === post.film.id),
  );
  const post = eligible.find(item => item.featured) ?? eligible[0];
  if (!post) return null;
  const film = films.find(item => item.id === post.film.id)!;
  return (
    <section className="community-pick" aria-label="From the community">
      <Art src={filmArt(film)} />
      <div className="relative max-w-2xl">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-[#ffce8c]">
          <MessagesSquare size={18} />From the community
        </div>
        <h2 className="my-4 line-clamp-3 text-2xl leading-tight tracking-tight wrap-anywhere md:text-4xl">
          {post.title || post.body}
        </h2>
        {post.title && post.body && <p className="mb-4 line-clamp-2 wrap-anywhere">{post.body}</p>}
        <p className="text-sm text-white/80 wrap-anywhere">{post.author.display_name} on {film.title}</p>
        <Link className="btn glass mt-6" href={`/test/community/posts/${post.id}`}>Join the conversation</Link>
      </div>
    </section>
  );
}
