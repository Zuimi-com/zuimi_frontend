"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { api } from "@/lib/viewer/api";

import { CHOICE_KEY, TrackingChoice, useTrackingChoice } from "../TrackingQuestion";
import { FormError, Loaded } from "../ui";
import { useForm } from "../useForm";

export default function Privacy() {
  const choice = useQuery({ queryKey: CHOICE_KEY, queryFn: () => api<TrackingChoice>("insights/choice") });
  const { save } = useTrackingChoice();
  const form = useForm(() => save(!choice.data?.tracking));
  return (
    <Loaded query={choice}>
      {({ tracking }) => (
        <div className="stack">
          <label className="check">
            <input type="checkbox" role="switch" checked={tracking} disabled={form.busy} onChange={() => void form.submit()} />
            <span className="font-semibold">Record how I use Zuimi</span>
          </label>
          <FormError>{form.error}</FormError>
          <p className="mut">
            When this is on, we record the screens you open and for how long, the trailers and films you play and how far
            you get, and the steps you take when you buy. It helps us improve Zuimi.
          </p>
          <p className="mut">We never record your passwords, your card details or what you write.</p>
          <p className="mut">
            Turning this off works on all your devices. What was recorded before is kept until your account is deleted.
          </p>
          <Link href="/test/privacy-policy" className="link">
            Read the Privacy Policy
          </Link>
        </div>
      )}
    </Loaded>
  );
}
