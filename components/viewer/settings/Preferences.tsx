"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { api, ViewerApiError } from "@/lib/viewer/api";
import { isEmail } from "@/lib/viewer/password";
import { keys, useProfile } from "@/lib/viewer/queries";
import type { Profile } from "@/lib/viewer/types";

import GenrePicker from "../GenrePicker";
import { FormError, Loaded } from "../ui";
import { FormProblem, useForm } from "../useForm";
import { ThemeChoice, useViewer } from "../ViewerRoot";

function InterestsForm({ profile }: { profile: Profile }) {
  const client = useQueryClient();
  const [genres, setGenres] = useState(profile.preferred_genres_data.map((genre) => genre.id));
  const form = useForm(async () => {
    client.setQueryData(
      keys.profile,
      await api<Profile>("user/profile", { method: "PUT", body: { preferred_genre_ids: genres } }),
    );
    void client.invalidateQueries({ queryKey: keys.recommended });
    toast.success("Interests saved");
  });
  return (
    <>
      <p className="mut mb-4">We use these to choose what shows up on Home.</p>
      <GenrePicker value={genres} onChange={setGenres} />
      <FormError>{form.error}</FormError>
      <button type="button" className="btn main mt-5" disabled={form.busy} onClick={() => void form.submit()}>
        {form.busy ? "Saving…" : "Save interests"}
      </button>
    </>
  );
}

export function Interests() {
  const profile = useProfile();
  return <Loaded query={profile}>{(data) => <InterestsForm profile={data} />}</Loaded>;
}

const THEMES: Record<ThemeChoice, string> = { dark: "Dark", light: "Light", system: "Match this device" };

export function Appearance() {
  const { theme, setTheme } = useViewer();
  return (
    <fieldset>
      <legend className="sr-only">Appearance</legend>
      {(Object.keys(THEMES) as ThemeChoice[]).map((key) => (
        <label key={key} className="check">
          <input type="radio" name="theme" checked={theme === key} onChange={() => setTheme(key)} />
          <span>{THEMES[key]}</span>
        </label>
      ))}
    </fieldset>
  );
}

function NewsletterForm({ initial }: { initial: string }) {
  const [email, setEmail] = useState(initial);
  const [result, setResult] = useState("");
  const form = useForm(async () => {
    const address = email.trim().toLowerCase();
    if (!isEmail(address)) throw new FormProblem("Enter a valid email address.");
    try {
      await api("newsletter/subscribe", { method: "POST", body: { email: address } });
      setResult("You’re subscribed to the Zuimi newsletter.");
    } catch (error) {
      if (!(error instanceof ViewerApiError) || !/already subscribed/i.test(error.message)) throw error;
      setResult("This email is already subscribed.");
    }
  });
  if (result) return <p role="status">{result}</p>;
  return (
    <form className="stack" onSubmit={form.submit}>
      <p className="mut">Get film news and Zuimi updates in your inbox.</p>
      <label className="field">
        Email address
        <input className="input" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <FormError>{form.error}</FormError>
      <button className="btn main justify-self-start" disabled={form.busy}>
        {form.busy ? "Subscribing…" : "Subscribe"}
      </button>
    </form>
  );
}

export function Newsletter() {
  const profile = useProfile();
  return <Loaded query={profile}>{(data) => <NewsletterForm initial={data.email ?? ""} />}</Loaded>;
}
