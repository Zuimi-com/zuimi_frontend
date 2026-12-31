"use client";

import { Paperclip } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";

import PictureField from "@/components/viewer/help/PictureField";
import PageHead from "@/components/viewer/PageHead";
import { FormError, LoadError, Loading } from "@/components/viewer/ui";
import { FormProblem, useForm } from "@/components/viewer/useForm";
import { ViewerApiError } from "@/lib/viewer/api";
import { dateTime } from "@/lib/viewer/format";
import { HelpCaseDetail, HelpMessage, useHelpActions, useHelpCase } from "@/lib/viewer/support";

const NEXT_STEP: Record<HelpCaseDetail["status"], string> = {
  open: "We have your message. We’ll reply here and by email.",
  waiting: "Support replied. Write below if you still need help.",
  closed: "This case is closed. Write below to open it again.",
};

function Message({ item }: { item: HelpMessage }) {
  return (
    <li className={`w-fit max-w-[88%] ${item.from_support ? "panel" : "note justify-self-end"}`}>
      <span className="mut small block">
        {item.from_support ? "Zuimi support" : "You"} · {dateTime(item.created_at)}
      </span>
      <span className="break whitespace-pre-wrap">{item.body}</span>
      {item.attachment_url && (
        <a className="link gap-2" href={item.attachment_url} target="_blank" rel="noreferrer">
          <Paperclip size={16} aria-hidden="true" /> <span className="break">{item.attachment_name || "Open picture"}</span>
        </a>
      )}
      {!item.attachment_url && item.attachment_name && <span className="mut small block">{item.attachment_name}</span>}
    </li>
  );
}

function Reply({ id }: { id: number }) {
  const [message, setMessage] = useState("");
  const [picture, setPicture] = useState<File | null>(null);
  const { reply } = useHelpActions();
  const form = useForm(async () => {
    if (!message.trim()) throw new FormProblem("Write a message first.");
    await reply.mutateAsync({ id, message: message.trim(), attachment: picture });
    setMessage("");
    setPicture(null);
  });
  return (
    <form className="stack mt-6" onSubmit={form.submit}>
      <label className="field">
        Your reply
        <textarea
          className="input"
          rows={4}
          maxLength={5000}
          disabled={form.busy}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
      </label>
      <PictureField value={picture} onChange={setPicture} onProblem={form.setError} />
      <FormError>{form.error}</FormError>
      <button className="btn main justify-self-start" disabled={form.busy}>
        {form.busy ? "Sending…" : "Send"}
      </button>
    </form>
  );
}

export default function HelpCasePage() {
  const { id } = useParams<{ id: string }>();
  const number = /^\d{1,15}$/.test(id) ? Number(id) : null;
  const query = useHelpCase(number);
  const item = query.data;
  const missing = number === null || (query.error instanceof ViewerApiError && query.error.status === 404);
  return (
    <div className="page read">
      <PageHead title={item?.subject ?? "Your message"} back={{ href: "/test/help", label: "Back to Get help" }} />
      {missing ? (
        <p className="mut">We couldn’t find that message.</p>
      ) : item ? (
        <>
          <h1 className="h2 only-phone break mb-1">{item.subject}</h1>
          <p className="mut" role="status">
            Case {item.id} · {NEXT_STEP[item.status]}
          </p>
          <ul className="mt-5 grid gap-3" aria-label="Messages">
            {item.messages.map((message) => (
              <Message key={message.id} item={message} />
            ))}
          </ul>
          <Reply key={item.id} id={item.id} />
        </>
      ) : query.error ? (
        <LoadError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <Loading />
      )}
    </div>
  );
}
