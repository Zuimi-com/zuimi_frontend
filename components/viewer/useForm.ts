"use client";

import { FormEvent, useRef, useState } from "react";

import { errorText } from "@/lib/viewer/api";

/** Runs a form once at a time. Throw a FormProblem to explain what to correct. */
export class FormProblem extends Error {}

export function useForm(run: () => Promise<void>) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      await run();
    } catch (problem) {
      setError(problem instanceof FormProblem ? problem.message : errorText(problem));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  return { error, setError, busy, submit };
}
