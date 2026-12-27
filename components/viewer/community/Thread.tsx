"use client";

import Link from "next/link";
import { useState } from "react";

import { revealSpoiler, useComments, useCommunityActions } from "@/lib/viewer/community";
import { timeAgo } from "@/lib/viewer/format";
import type { Comment } from "@/lib/viewer/types";

import { Avatar, FormError, Loading, LoadError, More } from "../ui";
import { FormProblem, useForm } from "../useForm";
import RepostButton from "./RepostButton";
import ContentMenu, { reportFailure } from "./ContentMenu";
import { AuthorName, LikeButton, personLink } from "./parts";

const MAX_DEPTH = 3;
type Place = { film: string; post?: string };

function CommentForm({ place, parent, onDone }: { place: Place; parent?: Comment; onDone?: () => void }) {
  const { comment } = useCommunityActions();
  const [body, setBody] = useState("");
  const [spoiler, setSpoiler] = useState(false);
  const form = useForm(async () => {
    if (!body.trim()) throw new FormProblem("Write something first.");
    await comment.mutateAsync({ ...place, parent: parent?.id, body: body.trim(), spoiler });
    setBody("");
    setSpoiler(false);
    onDone?.();
  });
  return (
    <form className="mt-3" onSubmit={form.submit}>
      <label className="field">
        {parent ? `Reply to ${parent.author.display_name}` : "Add a comment"}
        <textarea
          className="input"
          rows={2}
          maxLength={5000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          autoFocus={Boolean(parent)}
        />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <label className="check mut grow text-sm">
          <input type="checkbox" checked={spoiler} onChange={(event) => setSpoiler(event.target.checked)} /> Spoiler
        </label>
        {parent && (
          <button type="button" className="btn sm" onClick={onDone}>
            Cancel
          </button>
        )}
        <button className="btn sm" disabled={form.busy}>
          {form.busy ? "Posting…" : "Post"}
        </button>
      </div>
      <FormError>{form.error}</FormError>
    </form>
  );
}

export function CommentItem({ comment, place }: { comment: Comment; place: Place }) {
  const [shown, setShown] = useState<string | null>(null);
  const [replying, setReplying] = useState(false);
  const [open, setOpen] = useState(false);
  const target = { kind: "comment" as const, id: comment.id };
  const concealed = comment.concealed && shown === null;

  return (
    <li>
      <div className="flex gap-3 pb-1 pt-3.5">
        <Link href={personLink(comment.author.id)} aria-label={comment.author.display_name} className="h-11 w-9 flex-none">
          <Avatar name={comment.author.display_name} src={comment.author.avatar} />
        </Link>
        <div className="grow">
          <div className="flex items-start gap-1">
            <div className="grow">
              <AuthorName author={comment.author} /> <span className="mut small">{timeAgo(comment.created_at)}</span>
            </div>
            <div className="-my-2.5">
              <ContentMenu author={comment.author} target={target} />
            </div>
          </div>
          {concealed ? (
            <button
              type="button"
              className="btn sm my-1.5"
              onClick={() =>
                revealSpoiler<Comment>(target)
                  .then((full) => setShown(full.body ?? ""))
                  .catch(reportFailure)
              }
            >
              Show spoiler
            </button>
          ) : (
            <p className="break whitespace-pre-line">{shown ?? comment.body}</p>
          )}
          <div className="-ml-3 flex flex-wrap items-center">
            <RepostButton source={{ ...comment, kind: "comment" }} />
            <LikeButton target={target} liked={comment.liked} count={comment.reaction_count} />
            {comment.depth < MAX_DEPTH && (
              <button type="button" className="btn sm quiet" onClick={() => setReplying(!replying)}>
                Reply
              </button>
            )}
            {comment.reply_count > 0 && (
              <button type="button" className="btn sm quiet" aria-expanded={open} onClick={() => setOpen(!open)}>
                {open ? "Hide replies" : `${comment.reply_count} ${comment.reply_count === 1 ? "reply" : "replies"}`}
              </button>
            )}
          </div>
          {replying && (
            <CommentForm
              place={place}
              parent={comment}
              onDone={() => {
                setReplying(false);
                setOpen(true);
              }}
            />
          )}
        </div>
      </div>
      {open && (
        <div className="ml-4 border-l border-[var(--line2)] pl-3.5">
          <CommentList place={place} parent={comment.id} />
        </div>
      )}
    </li>
  );
}

function CommentList({ place, parent }: { place: Place; parent?: string }) {
  const comments = useComments({ ...place, parent });
  if (comments.isPending) return <Loading label="Loading comments…" />;
  if (comments.error && !comments.items.length) return <LoadError error={comments.error} retry={() => void comments.refetch()} />;
  if (!comments.items.length) return parent ? null : <p className="mut mt-2">No comments yet.</p>;
  return (
    <>
      <ul className="mt-2">
        {comments.items.map((comment) => (
          <CommentItem key={comment.id} comment={comment} place={place} />
        ))}
      </ul>
      <More query={comments} />
    </>
  );
}

/** Comments on a film, or on a post when one is given. */
export default function Thread({ film, post }: Place) {
  const place = { film, post };
  return (
    <>
      <CommentForm place={place} />
      <CommentList place={place} />
    </>
  );
}
