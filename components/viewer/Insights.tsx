"use client";

import { usePathname } from "next/navigation";
import { createContext, ReactNode, useContext, useEffect, useState, useSyncExternalStore } from "react";

import { currentChoice, finishCheckout, insights, runInsights, watchChoice } from "@/lib/viewer/insights";
import { screenFor } from "@/lib/viewer/insights/screens";

import TrackingQuestion, { useTrackingChoice } from "./TrackingQuestion";

const NameContext = createContext<(name: string | null) => void>(() => undefined);

/** Names a step that shares its address with another one. */
export function ScreenName({ name }: { name: string }) {
  const setName = useContext(NameContext);
  useEffect(() => {
    setName(name);
    return () => setName(null);
  }, [name, setName]);
  return null;
}

/** Never in the way of a film, a payment or signing in. */
const NOT_ASKED_ON = ["watch", "buy_tokens", "sign_in", "verify"];

/** Records how long each screen is in view, once the person has agreed to it. */
export default function Insights({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [name, setName] = useState<string | null>(null);
  const found = screenFor(pathname);
  const screen = name ?? found?.screen;
  const film = found?.film;
  const signedIn = Boolean(found) && !["welcome", "sign_in", "sign_up"].includes(found?.screen ?? "");

  useEffect(() => {
    finishCheckout();
    return runInsights();
  }, []);
  useEffect(() => {
    if (!screen) return;
    return insights().start({ kind: "screen", screen, ...(film ? { film } : {}) }).end;
  }, [screen, film]);

  const { check } = useTrackingChoice();
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    setChecked(false);
    if (!signedIn) return;
    let active = true;
    void check()
      .then(() => active && setChecked(true))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [signedIn, check]);
  const choice = useSyncExternalStore(watchChoice, currentChoice, () => undefined);
  const ask = choice === null && Boolean(screen) && !NOT_ASKED_ON.includes(screen ?? "") && (checked || !signedIn);

  return (
    <NameContext.Provider value={setName}>
      {children}
      {ask && <TrackingQuestion signedIn={signedIn} />}
    </NameContext.Provider>
  );
}
