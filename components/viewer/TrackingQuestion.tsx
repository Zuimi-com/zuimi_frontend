"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo } from "react";

import { api } from "@/lib/viewer/api";
import { insights } from "@/lib/viewer/insights";

import { FormError } from "./ui";
import { useForm } from "./useForm";

export type TrackingChoice = { tracking: boolean; asked: boolean };
export const CHOICE_KEY = ["insights-choice"];

export function useTrackingChoice() {
  const client = useQueryClient();
  return useMemo(() => {
    const choose = (tracking: boolean) => insights().setChoice(tracking ? "yes" : "no");
    const save = async (tracking: boolean) => {
      const saved = await api<TrackingChoice>("insights/choice", { method: "PUT", body: { tracking } });
      client.setQueryData(CHOICE_KEY, saved);
      choose(saved.tracking);
    };
    /** The account's answer wins. An answer given here before signing in is passed on to an account without one. */
    const check = async () => {
      const { tracking, asked } = await api<TrackingChoice>("insights/choice");
      const here = insights().choice();
      if (asked) choose(tracking);
      else if (here) await save(here === "yes");
    };
    return { choose, save, check };
  }, [client]);
}

/** Both answers look the same on purpose, and nothing is recorded until one of them is yes. */
export default function TrackingQuestion({ signedIn }: { signedIn: boolean }) {
  const { choose, save } = useTrackingChoice();
  const answer = async (tracking: boolean) => (signedIn ? save(tracking) : choose(tracking));
  const no = useForm(() => answer(false));
  const yes = useForm(() => answer(true));
  const busy = no.busy || yes.busy;
  return (
    <section className="ask" aria-labelledby="ask-title">
      <h2 id="ask-title" className="h3">
        Can we record how you use Zuimi?
      </h2>
      <p className="mut text-sm">
        We’d record the screens you open, the trailers and films you play, and the steps you take when you sign up or buy,
        to help us improve Zuimi. Everything works the same if you say no, and you can change your answer at any time in
        Settings, under Privacy.
      </p>
      <p className="mut text-sm">
        Please review our{" "}
        <Link href="/test/privacy-policy" target="_blank" className="link-inline">
          Privacy Policy
        </Link>{" "}
        before you choose.
      </p>
      <FormError>{no.error || yes.error}</FormError>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn" disabled={busy} onClick={() => void no.submit()}>
          No, don’t record
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => void yes.submit()}>
          Yes, record
        </button>
      </div>
    </section>
  );
}
