"use client";

import { useState } from "react";

import { FormError } from "@/components/viewer/ui";
import { FormProblem, useForm } from "@/components/viewer/useForm";

export default function CodeForm({
  sentTo,
  cta,
  onCode,
  onResend,
}: {
  sentTo: string;
  cta: string;
  onCode: (code: string) => Promise<void>;
  onResend?: () => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const form = useForm(async () => {
    if (code.length !== 6) throw new FormProblem("Enter the 6-digit code.");
    await onCode(code);
  });
  const resend = useForm(async () => {
    setNotice("");
    await onResend?.();
    setNotice("A new code is on its way. Use the latest one you receive.");
  });
  return (
    <form className="stack" onSubmit={form.submit}>
      <p className="mut">We sent a 6-digit code to {sentTo}. Check your spam folder if you can’t see it.</p>
      <label className="field">
        Verification code
        <input
          className="input num !text-2xl tracking-[.3em]"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          autoFocus
        />
      </label>
      <FormError>{form.error || resend.error}</FormError>
      {notice && <p role="status">{notice}</p>}
      <button className="btn lg main wide" disabled={form.busy}>
        {form.busy ? "Checking…" : cta}
      </button>
      {onResend && (
        <button type="button" className="link justify-self-start" disabled={resend.busy} onClick={() => void resend.submit()}>
          {resend.busy ? "Sending…" : "Send a new code"}
        </button>
      )}
    </form>
  );
}
