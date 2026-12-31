"use client";

import type Hls from "hls.js";
import { RefObject, useCallback, useEffect, useRef, useState } from "react";

import { errorText, stream, ViewerApiError } from "@/lib/viewer/api";
import { useWallet } from "@/lib/viewer/queries";
import { FINISHED_AT, recordViewing } from "@/lib/viewer/recent";
import type { PlaybackSession } from "@/lib/viewer/types";

const DEVICE_KEY = "zuimi:viewer-device-id";
const PROGRESS_EVERY_MS = 10_000;
/** A session that has to be replaced sooner than this is failing, not expiring. */
const RENEW_AFTER_MS = 20_000;

export type Problem = { title: string; body: string; action: "retry" | "film" };

/** One ID per browser, so watching again here does not look like a new device. */
function deviceId() {
  const existing = window.localStorage.getItem(DEVICE_KEY);
  if (existing) return existing;
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  const id = `web-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  window.localStorage.setItem(DEVICE_KEY, id);
  return id;
}

function explain(error: unknown): Problem {
  const { code = "", message = "" } = error instanceof ViewerApiError ? error : {};
  if (code === "film_not_on_web") {
    return {
      title: "This film can’t play on the website yet",
      body: "Watch it in the Zuimi app on your phone for now. Your purchase is safe.",
      action: "film",
    };
  }
  if (/simultaneous playback limit/i.test(message)) {
    return {
      title: "You’re already watching on two screens",
      body: "Stop watching on one of them, then try again here.",
      action: "retry",
    };
  }
  if (/not entitled/i.test(message)) {
    return { title: "You don’t own this film yet", body: "Buy it once and watch it as often as you like.", action: "film" };
  }
  if (/device is blocked/i.test(message)) {
    return { title: "This browser can’t be used", body: "Please contact Zuimi support for help.", action: "film" };
  }
  return { title: "This film couldn’t start", body: errorText(error), action: "retry" };
}

const LOST: Problem = {
  title: "The film stopped loading",
  body: "Check your connection and try again. You’ll carry on from the same place.",
  action: "retry",
};

/** Runs the streaming session behind a video element: start, keep alive, renew, save the position and end. */
export function usePlayback(filmId: string, videoRef: RefObject<HTMLVideoElement | null>) {
  // Identifying the account must not start another streaming session.
  const owner = useWallet().data?.user;
  const account = useRef(owner);
  useEffect(() => { account.current = owner; }, [owner]);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [resumedAt, setResumedAt] = useState(0);
  const [heights, setHeights] = useState<number[]>([]);
  const [quality, setQualityState] = useState(0);
  const hlsRef = useRef<Hls | null>(null);
  /** Where to carry on when a session is replaced part way through. */
  const carryOn = useRef<number | null>(null);
  /** The previous session's goodbye, so its replacement is not counted as another screen. */
  const ending = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let closed = false;
    let session: PlaybackSession | null = null;
    let startedAt = 0;
    let mediaRecovered = false;
    // Until a picture shows, the element's time is 0 and says nothing about where the viewer is.
    let played = false;
    const timers: number[] = [];
    const cleanups: (() => void)[] = [];

    const position = () => {
      const duration = played && Number.isFinite(video.duration) ? video.duration : 0;
      return {
        position_seconds: video.currentTime,
        duration_seconds: duration,
        completed: duration > 0 && video.currentTime / duration >= FINISHED_AT,
      };
    };
    const fail = (next: Problem) => {
      if (closed) return;
      if (played) carryOn.current = video.currentTime;
      timers.forEach((timer) => window.clearInterval(timer));
      end();
      video.pause();
      setLoading(false);
      setProblem(next);
    };
    /** Replaces a session that ran out, without the viewer noticing. */
    const renew = () => {
      if (closed) return;
      if (Date.now() - startedAt < RENEW_AFTER_MS) return fail(LOST);
      if (played) carryOn.current = video.currentTime;
      setAttempt((count) => count + 1);
    };
    const checkpoint = () => {
      const state = position();
      recordViewing(account.current, {
        id: filmId, seconds: state.position_seconds, duration: state.duration_seconds,
      });
      return state;
    };
    const saveProgress = () => {
      if (!session || !played) return;
      void stream(`sessions/${session.session_id}/progress`, checkpoint()).catch(() => undefined);
    };
    const end = () => {
      if (!session) return;
      ending.current = stream(`sessions/${session.session_id}/end`, checkpoint(), true).catch(() => undefined);
      session = null;
    };

    const start = async () => {
      setLoading(true);
      setProblem(null);
      let started: PlaybackSession;
      try {
        await ending.current;
        if (closed) return;
        started = await stream<PlaybackSession>("sessions", { movie_id: filmId, device_id: deviceId() });
      } catch (error) {
        fail(explain(error));
        return;
      }
      session = started;
      startedAt = Date.now();
      if (closed) return end();

      const from = carryOn.current ?? started.resume_position_seconds;
      setResumedAt(carryOn.current === null ? from : 0);
      const play = () => void video.play().catch(() => undefined);

      const { default: Hls } = await import("hls.js");
      if (closed) return;
      if (Hls.isSupported()) {
        const hls = new Hls({ startPosition: from || -1 });
        hlsRef.current = hls;
        cleanups.push(() => {
          hls.destroy();
          hlsRef.current = null;
        });
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setHeights([...new Set(hls.levels.map((level) => level.height).filter(Boolean))].sort((a, b) => b - a));
          setQualityState(0);
          play();
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;
          if (data.response?.code === 403) renew();
          else if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !mediaRecovered) {
            mediaRecovered = true;
            hls.recoverMediaError();
          } else fail(LOST);
        });
        hls.loadSource(started.manifest_url);
        hls.attachMedia(video);
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        // iPhones play the stream themselves.
        const ready = () => {
          if (from) video.currentTime = from;
          play();
        };
        video.addEventListener("loadedmetadata", ready, { once: true });
        video.addEventListener("error", renew);
        cleanups.push(() => {
          video.removeEventListener("loadedmetadata", ready);
          video.removeEventListener("error", renew);
          video.removeAttribute("src");
          video.load();
        });
        video.src = started.manifest_url;
      } else {
        fail({ title: "This browser can’t play films", body: "Please update it, or open Zuimi in another browser.", action: "film" });
        return;
      }

      timers.push(
        window.setInterval(() => {
          void stream(`sessions/${started.session_id}/heartbeat`, position()).catch((error) => {
            if (error instanceof ViewerApiError && error.status === 403) renew();
          });
        }, Math.max(5, started.heartbeat_every_seconds || 30) * 1000),
        window.setInterval(() => {
          if (!video.paused) saveProgress();
        }, PROGRESS_EVERY_MS),
      );
    };

    // Waiting one tick lets a page that closes at once leave without taking a screen.
    const starting = window.setTimeout(() => void start());
    const back = (event: PageTransitionEvent) => {
      if (event.persisted) setAttempt((count) => count + 1);
    };
    const onPlaying = () => {
      played = true;
    };
    video.addEventListener("playing", onPlaying);
    video.addEventListener("pause", saveProgress);
    window.addEventListener("pagehide", end);
    window.addEventListener("pageshow", back);
    return () => {
      closed = true;
      window.clearTimeout(starting);
      timers.forEach((timer) => window.clearInterval(timer));
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("pause", saveProgress);
      window.removeEventListener("pagehide", end);
      window.removeEventListener("pageshow", back);
      end();
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [attempt, filmId, videoRef]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  /** 0 lets the player choose. */
  const setQuality = useCallback((height: number) => {
    const hls = hlsRef.current;
    if (!hls) return;
    hls.nextLevel = height ? hls.levels.findIndex((level) => level.height === height) : -1;
    setQualityState(height);
  }, []);

  return { loading, setLoading, problem, retry, resumedAt, heights, quality, setQuality };
}
