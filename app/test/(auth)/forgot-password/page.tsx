"use client";

import Link from "next/link";
import { useState } from "react";

import AuthFrame from "@/components/viewer/AuthFrame";
import PasswordInput from "@/components/viewer/PasswordInput";
import { FormError } from "@/components/viewer/ui";
import { FormProblem, useForm } from "@/components/viewer/useForm";
import { auth } from "@/lib/viewer/api";
import { isEmail, isStrongPassword, PASSWORD_RULE } from "@/lib/viewer/password";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<"email" | "reset" | "done">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");

  const request = useForm(async () => {
    const address = email.trim().toLowerCase();
    if (!isEmail(address)) throw new FormProblem("Enter a valid email address.");
    await auth("password-reset", { email: address });
    setStep("reset");
  });
  const reset = useForm(async () => {
    if (!code.trim()) throw new FormProblem("Enter the code from your email.");
    if (!isStrongPassword(password)) throw new FormProblem(PASSWORD_RULE);
    await auth("password-reset-confirm", { token: code.trim(), new_password: password });
    setStep("done");
  });

  if (step === "done") {
    return (
      <AuthFrame title="Password changed">
        <p className="mut mb-6">Sign in with your new password.</p>
        <Link href="/test/sign-in" className="btn lg main wide">
          Sign in
        </Link>
      </AuthFrame>
    );
  }
  if (step === "reset") {
    return (
      <AuthFrame title="Choose a new password">
        <form className="stack" onSubmit={reset.submit}>
          <p className="mut">If {email.trim()} has a Zuimi account, we’ve sent it a code.</p>
          <label className="field">
            Code from the email
            <input
              className="input"
              autoComplete="one-time-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoFocus
            />
          </label>
          <div>
            <PasswordInput label="New password" value={password} onChange={setPassword} autoComplete="new-password" />
            <p className="mut small mt-2">{PASSWORD_RULE}</p>
          </div>
          <FormError>{reset.error}</FormError>
          <button className="btn lg main wide" disabled={reset.busy}>
            {reset.busy ? "Saving…" : "Save password"}
          </button>
          <button type="button" className="link justify-self-start" onClick={() => setStep("email")}>
            Use another email address
          </button>
        </form>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title="Reset your password">
      <form className="stack" onSubmit={request.submit}>
        <p className="mut">Enter the email address on your account. We’ll send a code to reset your password.</p>
        <label className="field">
          Email address
          <input
            className="input"
            type="email"
            autoComplete="username"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <FormError>{request.error}</FormError>
        <button className="btn lg main wide" disabled={request.busy}>
          {request.busy ? "Sending…" : "Send code"}
        </button>
        <Link href="/test/sign-in" className="link justify-self-start">
          Back to sign in
        </Link>
      </form>
    </AuthFrame>
  );
}
