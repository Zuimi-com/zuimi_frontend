"use client";

import { Share2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

import ContentMenu, { reportFailure } from "@/components/viewer/community/ContentMenu";
import { AuthorLine, LikeButton } from "@/components/viewer/community/parts";
import { SharePost } from "@/components/viewer/community/RepostButton";
import SourceCard from "@/components/viewer/community/SourceCard";
import Thread from "@/components/viewer/community/Thread";
import { shareLink } from "@/components/viewer/share";
import { Art, Loaded } from "@/components/viewer/ui";
import { revealSpoiler, usePost } from "@/lib/viewer/community";
import type { Post } from "@/lib/viewer/types";

function PostDetails({ post }: { post: Post }) {
  const router = useRouter();
  const [revealed, setRevealed] = useState<Post | null>(null);
  const target = { kind: "post" as const, id: post.id };
  const shown = post.concealed ? revealed : post;
  return (
    <article>
      <Link href={`/test/films/${post.film.id}`} className="flex min-h-11 items-center gap-3 font-semibold hover:underline">
        <Art src={post.film.poster_image} className="thumb" /> {post.film.title}
      </Link>
      {shown?.title && <h1 className="headline break mb-4 mt-3.5">{shown.title}</h1>}
      <div className="mt-2 flex items-center gap-3">
        <AuthorLine author={post.author} when={post.created_at} />
        <ContentMenu editable={!post.is_repost} author={post.author} target={target} onRemoved={() => router.replace("/test/community")} />
      </div>
      {shown ? (
        <>
          {shown.source && <p className="mut mt-4 text-sm">{shown.is_repost ? "Reposted" : "Quoted"}</p>}
          {!shown.is_repost && <p className="break my-5 whitespace-pre-line text-lg leading-relaxed">{shown.body}</p>}
          {shown.source && <SourceCard film={shown.film} source={shown.source} />}
        </>
      ) : (
        <div className="note my-5">
          <b>This post contains spoilers for {post.film.title}.</b>
          <button
            type="button"
            className="btn sm mt-3 flex"
            onClick={() => revealSpoiler<Post>(target).then(setRevealed).catch(reportFailure)}
          >
            Show it
          </button>
        </div>
      )}
      <div className="mb-6 flex flex-wrap gap-2 border-y border-[var(--line)] py-1">
        <SharePost post={post} />
        <LikeButton target={target} liked={post.liked} count={post.reaction_count} />
        <button
          type="button"
          className="btn sm quiet"
          onClick={() => void shareLink(post.title || post.film.title, `/test/community/posts/${post.id}`)}
        >
          <Share2 size={18} /> Share
        </button>
      </div>
      <h2 className="h2">Comments</h2>
      <Thread film={post.film.id} post={post.id} />
    </article>
  );
}

export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const post = usePost(id);
  return (
    <div className="page read">
      <Link className="link only-wide mb-3" href="/test/community">
        Back to the community
      </Link>
      <Loaded query={post}>{(data) => <PostDetails post={data} />}</Loaded>
    </div>
  );
}
