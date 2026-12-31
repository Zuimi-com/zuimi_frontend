"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import AuthFrame from "@/components/viewer/AuthFrame";
import CodeForm from "@/components/viewer/auth/CodeForm";
import PasswordInput from "@/components/viewer/PasswordInput";
import { FormError } from "@/components/viewer/ui";
import { FormProblem, useForm } from "@/components/viewer/useForm";
import { useViewer } from "@/components/viewer/ViewerRoot";
import { auth } from "@/lib/viewer/api";
import { safeNext } from "@/lib/viewer/format";
import { isEmail, normalizePhone } from "@/lib/viewer/password";

function SignIn() {
  const router = useRouter();
  const { resetData } = useViewer();
  const next = useSearchParams().get("next");
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [credential, setCredential] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState("");

  const enter = () => {
    resetData();
    router.replace(safeNext(next));
    router.refresh();
  };
  const signIn = async () => {
    const value = credential.trim();
    if (method === "email" && !isEmail(value)) throw new FormProblem("Enter a valid email address.");
    if (!value || !password) throw new FormProblem("Enter your details to sign in.");
    const result = await auth("login", {
      ...(method === "email" ? { email: value.toLowerCase() } : { phone_number: normalizePhone(value) }),
      password,
    });
    if (result.requires_2fa && result.challenge_token) setChallenge(result.challenge_token);
    else enter();
  };
  const form = useForm(signIn);

  if (challenge) {
    return (
      <AuthFrame title="Enter your code">
        <CodeForm
          sentTo="your email address"
          cta="Confirm"
          onCode={async (otp) => {
            await auth("verify-login", { challenge_token: challenge, otp });
            enter();
          }}
          onResend={signIn}
        />
      </AuthFrame>
    );
  }
  const query = next ? `?next=${encodeURIComponent(safeNext(next))}` : "";
  return (
    <AuthFrame title="Sign in to your account">
      <form className="stack" onSubmit={form.submit}>
        <div role="group" aria-label="Sign in with" className="flex gap-2">
          {(["email", "phone"] as const).map((item) => (
            <button
              key={item}
              type="button"
              className="chip flex-1"
              aria-pressed={method === item}
              onClick={() => {
                setMethod(item);
                setCredential("");
                form.setError("");
              }}
            >
              {item === "email" ? "Email" : "Phone number"}
            </button>
          ))}
        </div>
        <label className="field">
          {method === "email" ? "Email address" : "Phone number"}
          <input
            key={method}
            className="input"
            type={method === "email" ? "email" : "tel"}
            autoComplete={method === "email" ? "username" : "tel"}
            placeholder={method === "email" ? "you@example.com" : "0803 123 4567"}
            value={credential}
            onChange={(event) => setCredential(event.target.value)}
          />
        </label>
        <PasswordInput label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
        <Link href="/test/forgot-password" className="link -mt-3 justify-self-end">
          Forgot password?
        </Link>
        <FormError>{form.error}</FormError>
        <button className="btn lg main wide" disabled={form.busy}>
          {form.busy ? "Signing in…" : "Sign in"}
        </button>
        <p className="mut">
          New to Zuimi?{" "}
          <Link href={`/test/sign-up${query}`} className="link">
            Create an account
          </Link>
        </p>
      </form>
    </AuthFrame>
  );
}

export default function SignInPage() {
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}
