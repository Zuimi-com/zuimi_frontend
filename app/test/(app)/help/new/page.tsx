"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import PictureField from "@/components/viewer/help/PictureField";
import PageHead from "@/components/viewer/PageHead";
import { FormError } from "@/components/viewer/ui";
import { FormProblem, useForm } from "@/components/viewer/useForm";
import { dateTime, naira } from "@/lib/viewer/format";
import { useFilms } from "@/lib/viewer/queries";
import { HELP_TOPICS, HelpTopic, useHelpActions, useHelpPayments } from "@/lib/viewer/support";

const TOPICS = Object.entries(HELP_TOPICS) as [HelpTopic, string][];

function HelpForm() {
  const router = useRouter();
  const params = useSearchParams();
  const linked = params.get("payment") ?? "";
  const [topic, setTopic] = useState<HelpTopic | "">(linked ? "payment" : "");
  const [payment, setPayment] = useState(linked);
  const [film, setFilm] = useState("");
  const [message, setMessage] = useState("");
  const [picture, setPicture] = useState<File | null>(null);
  const payments = useHelpPayments(topic === "payment").data ?? [];
  const films = useFilms().data ?? [];
  const { open } = useHelpActions();
  const form = useForm(async () => {
    if (!topic) throw new FormProblem("Choose what it is about.");
    if (!message.trim()) throw new FormProblem("Tell us what happened.");
    const saved = await open.mutateAsync({
      topic,
      message: message.trim(),
      attachment: picture,
      // Only what belongs to the chosen topic, in case it was changed.
      payment: topic === "payment" ? payment : undefined,
      film: topic === "film" ? film : undefined,
    });
    router.replace(`/test/help/${saved.id}`);
  });
  return (
    <form className="stack" onSubmit={form.submit}>
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">What is it about?</legend>
        {TOPICS.map(([value, label]) => (
          <label key={value} className="check">
            <input type="radio" name="topic" checked={topic === value} onChange={() => setTopic(value)} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      {topic === "payment" && (
        <label className="field">
          Which payment?
          <select className="input" value={payment} onChange={(event) => setPayment(event.target.value)}>
            <option value="">I can’t see it here</option>
            {linked && !payments.some((item) => item.reference === linked) && <option value={linked}>{linked}</option>}
            {payments.map((item) => (
              <option key={item.reference} value={item.reference}>
                {naira(item.amount / 100)}, {dateTime(item.created_at)}
                {item.credited ? ", tokens added" : ", no tokens added"}
              </option>
            ))}
          </select>
        </label>
      )}
      {topic === "film" && (
        <label className="field">
          Which film? (optional)
          <select className="input" value={film} onChange={(event) => setFilm(event.target.value)}>
            <option value="">Choose a film</option>
            {[...films]
              .sort((a, b) => a.title.localeCompare(b.title))
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
          </select>
        </label>
      )}
      <label className="field">
        What happened?
        <textarea className="input" rows={6} maxLength={5000} value={message} onChange={(event) => setMessage(event.target.value)} />
      </label>
      <PictureField value={picture} onChange={setPicture} onProblem={form.setError} />
      <FormError>{form.error}</FormError>
      <button className="btn lg main justify-self-start" disabled={form.busy}>
        {form.busy ? "Sending…" : "Send to support"}
      </button>
    </form>
  );
}

export default function NewHelpPage() {
  return (
    <div className="page read">
      <PageHead title="Write to support" back={{ href: "/test/help", label: "Back to Get help" }} />
      <Suspense>
        <HelpForm />
      </Suspense>
    </div>
  );
}
