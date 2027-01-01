"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/viewer/api";
import { insights } from "@/lib/viewer/insights";

import { FormError, Loaded } from "../ui";
import { useForm } from "../useForm";

type Choice = { tracking: boolean };
const KEY = ["insights-choice"];

export default function Privacy() {
  const client = useQueryClient();
  const choice = useQuery({ queryKey: KEY, queryFn: () => api<Choice>("insights/choice") });
  const form = useForm(async () => {
    const saved = await api<Choice>("insights/choice", { method: "PUT", body: { tracking: !choice.data?.tracking } });
    client.setQueryData(KEY, saved);
    insights().setOff(!saved.tracking);
  });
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
            We record the screens you open and for how long, the trailers and films you play and how far you get, and the
            steps you take when you buy. It helps us improve Zuimi and, later, suggest films you’ll like.
          </p>
          <p className="mut">We never record your passwords, your card details or what you write.</p>
          <p className="mut">
            Turning this off works on all your devices. What was recorded before is kept until your account is deleted.
          </p>
        </div>
      )}
    </Loaded>
  );
}
