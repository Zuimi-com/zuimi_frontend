"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import AuthFrame from "@/components/viewer/AuthFrame";
import GenrePicker from "@/components/viewer/GenrePicker";
import { FormError } from "@/components/viewer/ui";
import { FormProblem, useForm } from "@/components/viewer/useForm";
import { api } from "@/lib/viewer/api";
import { safeNext } from "@/lib/viewer/format";
import { keys } from "@/lib/viewer/queries";

function Setup() {
  const router = useRouter();
  const client = useQueryClient();
  const next = safeNext(useSearchParams().get("next"));
  const [username, setUsername] = useState("");
  const [born, setBorn] = useState("");
  const [genres, setGenres] = useState<string[]>([]);
  const today = new Date().toISOString().slice(0, 10);

  const form = useForm(async () => {
    const name = username.trim().replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9._]{3,30}$/.test(name)) {
      throw new FormProblem("Choose a username of 3 to 30 letters, numbers, dots or underscores.");
    }
    if (born && born > today) throw new FormProblem("Enter your real date of birth.");
    const check = await api<{ user_name_available?: boolean }>("user/profile/check-availability", {
      method: "POST",
      body: { user_name: name },
    });
    if (check.user_name_available === false) throw new FormProblem("That username is taken. Try another one.");
    await api("user/profile", {
      method: "PUT",
      body: { user_name: name, ...(born && { date_of_birth: born }), preferred_genre_ids: genres },
    });
    await client.invalidateQueries({ queryKey: keys.profile });
    router.replace(next);
  });

  return (
    <AuthFrame title="Set up your profile">
      <form className="stack" onSubmit={form.submit}>
        <label className="field">
          Username
          <input
            className="input"
            autoCapitalize="none"
            autoComplete="nickname"
            value={username}
            maxLength={31}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
        <label className="field">
          Date of birth (optional)
          <input className="input" type="date" max={today} value={born} onChange={(event) => setBorn(event.target.value)} />
        </label>
        <div>
          <p className="mb-2.5 text-sm font-semibold">Favourite genres</p>
          <GenrePicker value={genres} onChange={setGenres} />
        </div>
        <FormError>{form.error}</FormError>
        <button className="btn lg main wide" disabled={form.busy}>
          {form.busy ? "Saving…" : "Finish and start watching"}
        </button>
      </form>
    </AuthFrame>
  );
}

export default function SetupPage() {
  return (
    <Suspense>
      <Setup />
    </Suspense>
  );
}
