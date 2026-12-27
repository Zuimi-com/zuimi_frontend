"use client";

import { MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { errorText } from "@/lib/viewer/api";
import { REPORT_REASONS, useCommunityActions } from "@/lib/viewer/community";
import { useWallet } from "@/lib/viewer/queries";
import type { Author, Post, Target } from "@/lib/viewer/types";

import { Dialog, FormError } from "../ui";
import { FormProblem, useForm } from "../useForm";
import { QuotePostDialog } from "./RepostButton";

function ReportForm({ target, onDone }: { target: Target; onDone: () => void }) {
  const { report } = useCommunityActions();
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const form = useForm(async () => {
    if (!reason) throw new FormProblem("Choose a reason.");
    await report.mutateAsync({ target, reason, details: details.trim() });
    toast.success("Report sent. You can follow it in Settings.");
    onDone();
  });
  return (
    <form onSubmit={form.submit}>
      <fieldset className="grid">
        <legend className="sr-only">Reason</legend>
        {Object.entries(REPORT_REASONS).map(([value, label]) => (
          <label key={value} className="check">
            <input type="radio" name="reason" checked={reason === value} onChange={() => setReason(value)} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      <label className="field mb-3 mt-2">
        Details (optional)
        <textarea className="input" rows={2} maxLength={2000} value={details} onChange={(event) => setDetails(event.target.value)} />
      </label>
      <FormError>{form.error}</FormError>
      <button className="btn lg main wide mt-2" disabled={form.busy}>
        {form.busy ? "Sending…" : "Send report"}
      </button>
    </form>
  );
}

type MenuProps = { onRemoved?: () => void } & (
  | { post: Post }
  | { author: Author; target?: Target }
);

/** Options for a post, a comment or a person. */
export default function ContentMenu(props: MenuProps) {
  const { onRemoved } = props;
  const author = "post" in props ? props.post.author : props.author;
  const target: Target | undefined = "post" in props ? { kind: "post", id: props.post.id } : props.target;
  const original = "post" in props && !props.post.is_repost ? props.post : null;
  const router = useRouter();
  const mine = useWallet().data?.user === author.id;
  const { remove, block } = useCommunityActions();
  const [open, setOpen] = useState<"menu" | "quote" | "report" | "delete" | "block" | null>(null);
  const close = () => setOpen(null);
  const noun = target?.kind === "comment" ? "comment" : "post";

  const confirm = useForm(async () => {
    if (open === "delete" && target) {
      await remove.mutateAsync(target);
      toast.success(`Your ${noun} was deleted`);
    } else {
      await block.mutateAsync({ id: author.id, on: true });
      toast.success(`${author.display_name} is blocked`);
    }
    close();
    onRemoved?.();
  });

  if (mine && !target) return null;
  const option = "row font-semibold";
  return (
    <>
      <button type="button" className="icon" aria-label={target ? `Options for this ${noun}` : "Options for this person"} onClick={() => setOpen("menu")}>
        <MoreHorizontal size={20} />
      </button>
      {open === "menu" && (
        <Dialog title="Options" onClose={close}>
          {mine ? (
            <>
              {original && (
                <>
                  <button type="button" className={option} onClick={() => setOpen("quote")}>
                    Quote post
                  </button>
                  <button type="button" className={option} onClick={() => router.push(`/test/community/write?post=${original.id}`)}>
                    Edit post
                  </button>
                </>
              )}
              <button type="button" className={option} style={{ color: "var(--bad)" }} onClick={() => setOpen("delete")}>
                Delete {noun}
              </button>
            </>
          ) : (
            <>
              {target && (
                <button type="button" className={option} onClick={() => setOpen("report")}>
                  Report {noun}
                </button>
              )}
              <button type="button" className={option} style={{ color: "var(--bad)" }} onClick={() => setOpen("block")}>
                Block {author.display_name}
              </button>
            </>
          )}
        </Dialog>
      )}
      {open === "quote" && mine && original && <QuotePostDialog post={original} onClose={close} />}
      {open === "report" && target && (
        <Dialog title={`Report this ${noun}`} onClose={close}>
          <ReportForm target={target} onDone={close} />
        </Dialog>
      )}
      {(open === "delete" || open === "block") && (
        <Dialog title={open === "delete" ? `Delete this ${noun}?` : `Block ${author.display_name}?`} onClose={close}>
          <p className="mb-5">
            {open === "delete"
              ? "This can’t be undone."
              : "They won’t be able to interact with you, and you won’t see their posts. You can undo this in Settings."}
          </p>
          <FormError>{confirm.error}</FormError>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            <button type="button" className="btn" onClick={close}>
              Cancel
            </button>
            <button type="button" className="btn main" disabled={confirm.busy} onClick={() => void confirm.submit()}>
              {open === "delete" ? "Delete" : "Block"}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

export const reportFailure = (error: unknown) => toast.error(errorText(error));
