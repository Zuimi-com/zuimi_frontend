"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";

import { CommentItem } from "@/components/viewer/community/Thread";
import { Loaded } from "@/components/viewer/ui";
import { api } from "@/lib/viewer/api";
import type { Comment } from "@/lib/viewer/types";

export default function OriginalComment() {
  const { id } = useParams<{ id: string }>();
  const comment = useQuery({
    queryKey: ["community", "comment", id],
    queryFn: () => api<Comment>(`community/comments/${id}`),
  });
  return (
    <div className="page read">
      <h1 className="h1">Comment</h1>
      <Loaded query={comment}>{item => (
        <>
          <ul><CommentItem comment={item} place={{ film: item.film, post: item.post ?? undefined }} /></ul>
          <Link className="link mt-5" href={item.post ? `/test/community/posts/${item.post}` : `/test/films/${item.film}`}>
            Open full discussion
          </Link>
        </>
      )}</Loaded>
    </div>
  );
}
