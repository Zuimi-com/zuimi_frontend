"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { auth, SIGNED_OUT_EVENT, ViewerApiError } from "@/lib/viewer/api";
import { forgetViewer, insights } from "@/lib/viewer/insights";

import Insights from "./Insights";

export type ThemeChoice = "dark" | "light" | "system";
const THEME_KEY = "zuimi:viewer-theme";

const ViewerContext = createContext<{
  theme: ThemeChoice;
  setTheme: (theme: ThemeChoice) => void;
  signOut: () => Promise<void>;
  /** Forgets everything loaded for the previous account. */
  resetData: () => void;
} | null>(null);

export function useViewer() {
  const value = useContext(ViewerContext);
  if (!value) throw new Error("useViewer must be used inside ViewerRoot.");
  return value;
}

const createClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        // Asking again cannot help when the answer was a refusal.
        retry: (count, error) => count < 2 && !(error instanceof ViewerApiError && error.status >= 400 && error.status < 500),
      },
    },
  });

export default function ViewerRoot({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [client] = useState(createClient);
  const [theme, setThemeState] = useState<ThemeChoice>("dark");
  const [systemLight, setSystemLight] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "system") setThemeState(saved);
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const update = () => setSystemLight(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const leave = () => {
      client.clear();
      insights().forget();
      const { pathname, search } = window.location;
      if (/^\/test\/(welcome|sign-in|sign-up|forgot-password)/.test(pathname)) return;
      router.replace(`/test/sign-in?next=${encodeURIComponent(pathname + search)}`);
    };
    window.addEventListener(SIGNED_OUT_EVENT, leave);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, leave);
  }, [client, router]);

  const setTheme = useCallback((next: ThemeChoice) => {
    setThemeState(next);
    window.localStorage.setItem(THEME_KEY, next);
  }, []);

  const signOut = useCallback(async () => {
    await forgetViewer();
    await auth("logout");
    // A full page load leaves nothing of this account in memory, and no late request to bounce the next page.
    window.location.replace("/test/welcome");
  }, []);

  const resetData = useCallback(() => client.clear(), [client]);
  const value = useMemo(() => ({ theme, setTheme, signOut, resetData }), [theme, setTheme, signOut, resetData]);
  const light = theme === "light" || (theme === "system" && systemLight);

  return (
    <QueryClientProvider client={client}>
      <ViewerContext.Provider value={value}>
        <div className="zv" data-theme={light ? "light" : "dark"}>
          <Insights>{children}</Insights>
        </div>
      </ViewerContext.Provider>
    </QueryClientProvider>
  );
}
