"use client";

import { usePathname } from "next/navigation";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";

import { api } from "@/lib/viewer/api";
import { finishCheckout, insights, runInsights } from "@/lib/viewer/insights";
import { screenFor } from "@/lib/viewer/insights/screens";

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

/** Records how long each screen is in view. */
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
  useEffect(() => {
    // Nothing is sent while it is off, so this is how a browser learns that it was turned on again elsewhere.
    if (!signedIn || !insights().isOff()) return;
    void api<{ tracking: boolean }>("insights/choice")
      .then(({ tracking }) => insights().setOff(!tracking))
      .catch(() => undefined);
  }, [signedIn]);

  return <NameContext.Provider value={setName}>{children}</NameContext.Provider>;
}
