"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { api } from "@/lib/viewer/api";
import { isEmail, normalizePhone } from "@/lib/viewer/password";
import { keys, useProfile } from "@/lib/viewer/queries";
import type { Profile } from "@/lib/viewer/types";

import CodeForm from "../auth/CodeForm";
import { Avatar, Dialog, FormError, Loaded } from "../ui";
import { FormProblem, useForm } from "../useForm";

type Contact = { field: "email" | "phone_number"; value: string };

function Photo({ profile }: { profile: Profile }) {
  const client = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const upload = useForm(async () => {
    if (!file) return;
    const body = new FormData();
    body.append("image", file);
    client.setQueryData(keys.profile, await api<Profile>("user/profile/upload-picture", { method: "POST", body }));
    setFile(null);
    toast.success("Photo updated");
  });
  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={profile.full_name || "Zuimi"} src={profile.profile_picture} size={72} />
        <label className="btn sm relative focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[#1684ef]">
          {file ? "Choose another" : "Change photo"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </label>
        {file && (
          <button type="button" className="btn sm main" disabled={upload.busy} onClick={() => void upload.submit()}>
            {upload.busy ? "Uploading…" : "Save photo"}
          </button>
        )}
      </div>
      {file && <p className="mut break mt-2 text-sm">{file.name}</p>}
      <FormError>{upload.error}</FormError>
    </div>
  );
}

function Details({ profile }: { profile: Profile }) {
  const client = useQueryClient();
  const [name, setName] = useState(profile.full_name ?? "");
  const [userName, setUserName] = useState(profile.user_name ?? "");
  const [email, setEmail] = useState(profile.email ?? "");
  const [phone, setPhone] = useState(profile.phone_number ?? "");
  const [confirming, setConfirming] = useState<Contact | null>(null);

  const requestCode = (contact: Contact) =>
    api("user/profile/request-contact-change", { method: "POST", body: contact });

  const form = useForm(async () => {
    if (!name.trim()) throw new FormProblem("Enter your full name.");
    const address = email.trim().toLowerCase();
    const number = phone.trim() && normalizePhone(phone);
    if (address && !isEmail(address)) throw new FormProblem("Enter a valid email address.");

    const body: Record<string, string> = {};
    if (name.trim() !== profile.full_name) body.full_name = name.trim();
    if (userName.trim() && userName.trim() !== profile.user_name) body.user_name = userName.trim();
    let contact: Contact | null = null;
    // The address someone signs in with only changes after a code confirms the new one.
    if (address && address !== profile.email) {
      if (profile.signup_method === "email") contact = { field: "email", value: address };
      else body.email = address;
    }
    if (number && number !== profile.phone_number) {
      if (profile.signup_method === "phone") contact = { field: "phone_number", value: number };
      else body.phone_number = number;
    }
    if (Object.keys(body).length) {
      client.setQueryData(keys.profile, await api<Profile>("user/profile", { method: "PUT", body }));
      toast.success("Changes saved");
    } else if (!contact) toast("Nothing to change");
    if (contact) {
      await requestCode(contact);
      setConfirming(contact);
    }
  });

  return (
    <form className="stack" onSubmit={form.submit}>
      <label className="field">
        Full name
        <input className="input" autoComplete="name" maxLength={150} value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="field">
        Username
        <input className="input" autoComplete="off" autoCapitalize="none" value={userName} onChange={(event) => setUserName(event.target.value)} />
      </label>
      <label className="field">
        Email
        <input className="input" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label className="field">
        Phone number
        <input className="input" type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
      </label>
      <FormError>{form.error}</FormError>
      <button className="btn main justify-self-start" disabled={form.busy}>
        {form.busy ? "Saving…" : "Save changes"}
      </button>
      {confirming && (
        <Dialog title={confirming.field === "email" ? "Confirm your new email" : "Confirm your new number"} onClose={() => setConfirming(null)}>
          <CodeForm
            sentTo={confirming.value}
            cta="Confirm"
            onCode={async (token) => {
              client.setQueryData(
                keys.profile,
                await api<Profile>("user/profile/confirm-contact-change", { method: "POST", body: { token } }),
              );
              setConfirming(null);
              toast.success("Changes saved");
            }}
            onResend={async () => {
              await requestCode(confirming);
            }}
          />
        </Dialog>
      )}
    </form>
  );
}

export default function Account() {
  const profile = useProfile();
  return (
    <Loaded query={profile}>
      {(data) => (
        <div className="stack">
          <Photo profile={data} />
          <Details profile={data} />
        </div>
      )}
    </Loaded>
  );
}
