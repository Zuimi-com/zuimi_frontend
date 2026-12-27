"use client";

import { PenLine, Repeat2, Undo2 } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";

import { errorText } from "@/lib/viewer/api";
import { useRepost } from "@/lib/viewer/reposts";
import type { Post, RepostSource } from "@/lib/viewer/types";

import { Dialog, FormError } from "../ui";
import SourceCard, { type FilmSummary } from "./SourceCard";

type Props = {
  source: RepostSource;
  film?: FilmSummary;
  className?: string;
  label?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export default function RepostButton({ source, film, className = "btn sm quiet", label, onOpenChange }: Props) {
  const [host, setHost] = useState<Element | null>(null);
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const [spoiler, setSpoiler] = useState(false);
  const { status, publish } = useRepost(source, Boolean(host));
  const already = status.data?.reposted;
  const noun = source.kind;
  const close = () => {
    setHost(null);
    onOpenChange?.(false);
    setWriting(false);
    setText("");
    setSpoiler(false);
    publish.reset();
  };
  const send = (quote: boolean) => {
    if (publish.isPending || (quote && !text.trim())) return;
    publish.mutate(quote
      ? { action: "quote", body: text.trim(), spoiler: inherited || spoiler }
      : { action: already ? "undo" : "repost" },
    {
      onSuccess: () => {
        toast.success(quote ? "Quote posted" : already ? "Repost undone" : "Reposted to the community");
        close();
      },
    });
  };
  const action = already ? "Undo repost" : "Repost";
  const inherited = source.kind !== "film" && source.spoiler;
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" aria-expanded={Boolean(host)}
        aria-label={`Repost or quote ${noun}`} title={`Repost or quote ${noun}`}
        onClick={event => {
          setHost(event.currentTarget.closest(".zv"));
          onOpenChange?.(true);
        }}>
        <Repeat2 size={20} color={already ? "var(--good)" : "currentColor"} />
        {label && (already ? "Reposted" : "Repost")}
      </button>
      {host && createPortal(
        <Dialog title={writing ? `Quote ${noun}` : "Share with the community"} onClose={close}>
          {writing ? (
            <form onSubmit={event => { event.preventDefault(); send(true); }}>
              <label className="field">
                Your thoughts
                <textarea autoFocus required rows={4} className="input" maxLength={30000} value={text}
                  onChange={event => setText(event.target.value)} placeholder="What would you like to add?" />
              </label>
              <SourceCard film={film} source={source} preview />
              <label className="check mb-3">
                <input type="checkbox" checked={inherited || spoiler} disabled={inherited}
                  onChange={event => setSpoiler(event.target.checked)} />
                {inherited ? "Includes a spoiler from the original" : "Contains a spoiler"}
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" className="btn" disabled={publish.isPending}
                  onClick={() => { publish.reset(); setWriting(false); }}>Back</button>
                <button className="btn main" disabled={!text.trim() || publish.isPending}>
                  {publish.isPending ? "Posting…" : "Post quote"}
                </button>
              </div>
            </form>
          ) : (
            <>
              <button type="button" className="row" disabled={!status.isSuccess || status.isFetching || publish.isPending}
                onClick={() => send(false)} aria-label={action}>
                {already ? <Undo2 /> : <Repeat2 />}
                <span className="grow">
                  <b>{status.isPending ? "Checking repost…" : action}</b>
                  <span className="mut small block">
                    {already ? "Remove your repost from the community." : `Share this ${noun} immediately.`}
                  </span>
                </span>
                {Boolean(status.data?.count) && <span className="mut num">{status.data?.count}</span>}
              </button>
              <button type="button" className="row" aria-label="Quote" disabled={publish.isPending}
                onClick={() => { publish.reset(); setWriting(true); }}>
                <PenLine />
                <span className="grow"><b>Quote</b><span className="mut small block">Add your thoughts above the original.</span></span>
              </button>
              {status.isError && <button type="button" className="link" onClick={() => void status.refetch()}>
                Couldn’t check your repost. Retry
              </button>}
            </>
          )}
          <FormError>{publish.error ? errorText(publish.error) : ""}</FormError>
        </Dialog>, host,
      )}
    </>
  );
}

/** An instant repost points back to the original. A quote has its own author and text. */
export function SharePost({ post }: { post: Post }) {
  if (post.is_repost) {
    if (!post.source || "unavailable" in post.source) return null;
    return <RepostButton film={post.film} source={post.source} />;
  }
  return <RepostButton film={post.film} source={{ kind: "post", ...post }} />;
}
