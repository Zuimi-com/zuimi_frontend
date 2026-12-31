"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { api } from "@/lib/viewer/api";
import { isStrongPassword, PASSWORD_RULE } from "@/lib/viewer/password";
import { keys, useProfile } from "@/lib/viewer/queries";
import type { Profile } from "@/lib/viewer/types";

import CodeForm from "../auth/CodeForm";
import PasswordInput from "../PasswordInput";
import { Dialog, FormError, Loaded } from "../ui";
import { FormProblem, useForm } from "../useForm";

function TwoStep({ profile }: { profile: Profile }) {
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const on = profile.two_factor_enabled;
  const call = (action: string, body = {}) => api<Profile>(`user/security/2fa/${action}`, { method: "POST", body });
  const toggle = useForm(async () => {
    if (on) {
      client.setQueryData(keys.profile, await call("disable"));
      toast.success("Two-step sign in is off");
    } else {
      await call("request");
      setAsking(true);
    }
  });
  return (
    <div>
      <label className="check">
        <span className="grow">
          <b className="block">Two-step sign in</b>
          <span className="mut text-sm">We email you a code each time you sign in.</span>
        </span>
        <input type="checkbox" checked={on} disabled={toggle.busy} onChange={() => void toggle.submit()} />
      </label>
      <FormError>{toggle.error}</FormError>
      {asking && (
        <Dialog title="Turn on two-step sign in" onClose={() => setAsking(false)}>
          <CodeForm
            sentTo={profile.email || "your email"}
            cta="Turn on"
            onCode={async (token) => {
              client.setQueryData(keys.profile, await call("confirm", { token }));
              setAsking(false);
              toast.success("Two-step sign in is on");
            }}
            onResend={async () => {
              await call("request");
            }}
          />
        </Dialog>
      )}
    </div>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const form = useForm(async () => {
    if (!isStrongPassword(next)) throw new FormProblem(PASSWORD_RULE);
    if (next !== again) throw new FormProblem("The new passwords don’t match.");
    await api("user/change-password", {
      method: "POST",
      body: { current_password: current, new_password: next, confirm_new_password: again },
    });
    setCurrent("");
    setNext("");
    setAgain("");
    toast.success("Password changed");
  });
  return (
    <form className="stack" onSubmit={form.submit}>
      <h3 className="h3">Change password</h3>
      <PasswordInput label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" />
      <div>
        <PasswordInput label="New password" value={next} onChange={setNext} autoComplete="new-password" />
        <p className="mut small mt-2">{PASSWORD_RULE}</p>
      </div>
      <PasswordInput label="Confirm new password" value={again} onChange={setAgain} autoComplete="new-password" />
      <FormError>{form.error}</FormError>
      <button className="btn main justify-self-start" disabled={form.busy}>
        {form.busy ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}

export default function Security() {
  const profile = useProfile();
  return (
    <div className="grid gap-8">
      <Loaded query={profile}>{(data) => <TwoStep profile={data} />}</Loaded>
      <ChangePassword />
    </div>
  );
}
