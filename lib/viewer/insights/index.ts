import { createRecorder, InsightEvent, PlayState, Saved, TICK_MS, trackPlay } from "./recorder";

const WHO_KEY = "zuimi:viewer-insights";
const CHECKOUT_KEY = "zuimi:viewer-insights-checkout";
/** An open tab nobody has touched for this long is not being looked at, unless something is playing. */
const IDLE_MS = 2 * 60_000;

function read<T>(storage: () => Storage, key: string): T | null {
  try {
    return JSON.parse(storage().getItem(key) || "null");
  } catch {
    return null;
  }
}
function write(storage: () => Storage, key: string, value: unknown) {
  try {
    if (value === null) storage().removeItem(key);
    else storage().setItem(key, JSON.stringify(value));
  } catch {
    // A browser that refuses storage starts a new visit each time.
  }
}
const local = () => window.localStorage;
const session = () => window.sessionStorage;

let started: ReturnType<typeof create> | null = null;

function create() {
  return createRecorder(
    {
      platform: "web",
      now: Date.now,
      uuid: () => window.crypto.randomUUID(),
      // What is waiting stays in memory: two tabs must not send each other's events.
      save: (state) => write(local, WHO_KEY, { ...state, queue: undefined }),
      post: async (batch) => {
        const response = await fetch("/api/viewer/insights", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(batch),
          // Lets the last events leave with a page that is closing.
          keepalive: true,
        });
        const body = (await response.json().catch(() => null)) as { tracking?: boolean } | null;
        return { status: response.status, tracking: body?.tracking };
      },
    },
    read<Partial<Saved>>(local, WHO_KEY) ?? {},
  );
}

/** Only in the browser. */
export const insights = () => (started ??= create());
export const watchChoice = (watcher: () => void) => insights().watch(watcher);
export const currentChoice = () => insights().choice();

/** Keeps the clock running. Returns how to stop it. */
export function runInsights() {
  const recorder = insights();
  let touched = Date.now();
  const inUse = () =>
    document.visibilityState === "visible" &&
    (Date.now() - touched < IDLE_MS || [...document.querySelectorAll("video")].some((video) => !video.paused));
  const check = () => recorder.setVisible(inUse());
  const touch = () => {
    touched = Date.now();
    check();
  };
  const leave = () => recorder.setVisible(false);
  const timer = window.setInterval(() => {
    check();
    recorder.tick();
  }, TICK_MS);
  const inputs = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart"];
  inputs.forEach((name) => window.addEventListener(name, touch, { passive: true, capture: true }));
  const onVisibility = () => (document.visibilityState === "visible" ? touch() : leave());
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", leave);
  window.addEventListener("pageshow", touch);
  return () => {
    window.clearInterval(timer);
    inputs.forEach((name) => window.removeEventListener(name, touch, { capture: true }));
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", leave);
    window.removeEventListener("pageshow", touch);
  };
}

/** Paying leaves the website, so the purchase is picked up again by whichever page the person comes back to. */
export function rememberCheckout(event: InsightEvent) {
  if (!insights().isOff()) write(session, CHECKOUT_KEY, { event, leftAt: Date.now() });
}

/** The purchase that went to Paystack, once, with the seconds spent there. */
export function takeCheckout() {
  const checkout = read<{ event: InsightEvent; leftAt: number }>(session, CHECKOUT_KEY);
  if (!checkout) return null;
  write(session, CHECKOUT_KEY, null);
  return { event: checkout.event, away: Math.min((Date.now() - checkout.leftAt) / 1000, 24 * 60 * 60) };
}

export function finishCheckout() {
  const checkout = takeCheckout();
  if (!checkout) return;
  const { event, away } = checkout;
  insights().put({ ...event, details: { ...event.details, checkout_seconds: away } });
}

/** Records how a trailer or film is watched, until the returned function is called. */
export function followVideo(video: HTMLVideoElement, kind: "trailer" | "film", film: string) {
  const play = trackPlay(insights(), kind, film);
  const sample = (state: PlayState) => () => play.sample(video.currentTime, video.duration, state);
  const listeners: [string, () => void][] = [
    ["playing", sample("playing")],
    ["pause", sample("paused")],
    ["ended", sample("paused")],
    ["waiting", sample("loading")],
    ["timeupdate", () => !video.paused && !video.seeking && play.sample(video.currentTime, video.duration, "playing")],
  ];
  listeners.forEach(([name, listener]) => video.addEventListener(name, listener));
  return () => {
    listeners.forEach(([name, listener]) => video.removeEventListener(name, listener));
    play.end();
  };
}

/** Before signing out: send what is waiting, then start afresh for whoever is next. */
export async function forgetViewer() {
  await Promise.race([insights().flush(), new Promise((resolve) => setTimeout(resolve, 2000))]);
  insights().forget();
}
