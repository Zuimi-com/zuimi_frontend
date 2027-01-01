"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import AuthFrame from "@/components/viewer/AuthFrame";
import CodeForm from "@/components/viewer/auth/CodeForm";
import { ScreenName } from "@/components/viewer/Insights";
import PasswordInput from "@/components/viewer/PasswordInput";
import { FormError } from "@/components/viewer/ui";
import { FormProblem, useForm } from "@/components/viewer/useForm";
import { useViewer } from "@/components/viewer/ViewerRoot";
import { auth } from "@/lib/viewer/api";
import { safeNext } from "@/lib/viewer/format";
import { isEmail, isStrongPassword, PASSWORD_RULE } from "@/lib/viewer/password";

function SignUp() {
  const router = useRouter();
  const { resetData } = useViewer();
  const next = safeNext(useSearchParams().get("next"));
  const query = next === "/test" ? "" : `?next=${encodeURIComponent(next)}`;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [sent, setSent] = useState(false);

  const address = email.trim().toLowerCase();
  const form = useForm(async () => {
    if (!name.trim()) throw new FormProblem("Enter your full name.");
    if (!isEmail(address)) throw new FormProblem("Enter a valid email address.");
    if (!isStrongPassword(password)) throw new FormProblem(PASSWORD_RULE);
    if (!agreed) throw new FormProblem("Please agree to the terms to continue.");
    await auth("register", { full_name: name.trim(), email: address, password });
    setSent(true);
  });

  if (sent) {
    return (
      <AuthFrame title="Check your email">
        <ScreenName name="verify" />
        <CodeForm
          sentTo={address}
          cta="Verify account"
          onCode={async (token) => {
            await auth("activate", { token });
            const result = await auth("login", { email: address, password });
            resetData();
            router.replace(result.signed_in ? `/test/setup${query}` : `/test/sign-in${query}`);
            router.refresh();
          }}
          onResend={async () => {
            await auth("resend-activation", { email: address });
          }}
        />
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title="Create your account">
      <form className="stack" onSubmit={form.submit}>
        <label className="field">
          Full name
          <input className="input" autoComplete="name" value={name} maxLength={150} onChange={(event) => setName(event.target.value)} />
        </label>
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
        <div>
          <PasswordInput label="Password" value={password} onChange={setPassword} autoComplete="new-password" />
          <p className="mut small mt-2">{PASSWORD_RULE}</p>
        </div>
        <label className="check mut text-sm">
          <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
          <span>I agree to the Terms of Service and Privacy Policy</span>
        </label>
        <p className="mut small">
          We record how you use Zuimi so we can improve it. You can turn this off in Settings, under Privacy.
        </p>
        <FormError>{form.error}</FormError>
        <button className="btn lg main wide" disabled={form.busy}>
          {form.busy ? "Creating your account…" : "Create account"}
        </button>
        <p className="mut">
          Already have an account?{" "}
          <Link href={`/test/sign-in${query}`} className="link">
            Sign in
          </Link>
        </p>
      </form>
    </AuthFrame>
  );
}

export default function SignUpPage() {
  return (
    <Suspense>
      <SignUp />
    </Suspense>
  );
}
