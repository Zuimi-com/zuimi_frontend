"use client";

import { FastForward, Maximize, Minimize, Pause, Play, Rewind, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { ReactNode, useEffect, useRef, useState } from "react";

import { clock } from "@/lib/viewer/format";
import { followVideo } from "@/lib/viewer/insights";
import type { Film } from "@/lib/viewer/types";

import { Spinner } from "../ui";
import { usePlayback } from "./usePlayback";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const IDLE_MS = 2800;
const SKIP_SECONDS = 10;

type AppleVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

function Choice({ label, value, options, onChange }: { label: string; value: number; options: [number, string][]; onChange: (value: number) => void }) {
  return (
    <select
      aria-label={label}
      className="h-11 rounded-lg bg-transparent px-2 text-sm font-semibold text-white [&>option]:text-black"
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
    >
      {options.map(([option, text]) => (
        <option key={option} value={option}>
          {text}
        </option>
      ))}
    </select>
  );
}

export default function Player({ film, bar }: { film: Film; bar: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const { loading, setLoading, problem, retry, resumedAt, heights, quality, setQuality } = usePlayback(film.id, video);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [full, setFull] = useState(false);
  const [idle, setIdle] = useState(false);
  const idleTimer = useRef(0);

  const wake = () => {
    setIdle(false);
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setIdle(true), IDLE_MS);
  };
  const toggle = () => {
    const element = video.current;
    if (!element || problem) return;
    if (element.paused) void element.play().catch(() => undefined);
    else element.pause();
  };
  const seek = (to: number) => {
    const element = video.current;
    if (!element || !element.duration) return;
    element.currentTime = Math.min(Math.max(0, to), element.duration);
    setTime(element.currentTime);
  };
  const skip = (seconds: number) => seek((video.current?.currentTime ?? 0) + seconds);
  const toggleMute = () => {
    if (video.current) video.current.muted = !video.current.muted;
  };
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (frame.current?.requestFullscreen) void frame.current.requestFullscreen().catch(() => undefined);
    else (video.current as AppleVideo | null)?.webkitEnterFullscreen?.();
  };

  const shortcuts = useRef<(event: KeyboardEvent) => void>(() => undefined);
  shortcuts.current = (event) => {
    const target = event.target as HTMLElement;
    if (event.ctrlKey || event.metaKey || event.altKey || target.closest("input:not([type=range]), textarea, select, dialog")) return;
    // The seek and volume bars move with the arrow keys themselves.
    if (event.key.startsWith("Arrow") && target.matches("input")) return;
    const onButton = Boolean(target.closest("button, a"));
    const actions: Record<string, () => void> = {
      k: toggle,
      m: toggleMute,
      f: toggleFull,
      ArrowLeft: () => skip(-SKIP_SECONDS),
      ArrowRight: () => skip(SKIP_SECONDS),
      ...(onButton ? {} : { " ": toggle }),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    wake();
    action();
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => shortcuts.current(event);
    const onFull = () => setFull(document.fullscreenElement === frame.current);
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFull);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFull);
      window.clearTimeout(idleTimer.current);
    };
  }, []);

  useEffect(() => (video.current ? followVideo(video.current, "film", film.id) : undefined), [film.id]);

  const button = "icon text-white";
  return (
    <div ref={frame} className="player on-dark">
      <div className="watchbar">{bar}</div>
      <div className="stage" data-idle={idle && playing} onPointerMove={wake} onPointerDown={wake} onFocus={wake}>
        {/* Films have no subtitle files yet, so there is no track to offer. */}
        {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
        <video
          ref={video}
          playsInline
          onClick={toggle}
          onDoubleClick={toggleFull}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onPlaying={() => setLoading(false)}
          onCanPlay={() => setLoading(false)}
          onWaiting={() => setLoading(true)}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
          onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
          onLoadedMetadata={(event) => {
            event.currentTarget.playbackRate = speed;
          }}
          onVolumeChange={(event) => {
            setMuted(event.currentTarget.muted);
            setVolume(event.currentTarget.volume);
          }}
        />
        {loading && !problem && (
          <p role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2.5 font-semibold">
            <Spinner size={26} /> Loading film…
          </p>
        )}
        {resumedAt > 0 && time < resumedAt + 6 && time > 0 && (
          <p className="absolute left-4 top-4 rounded-lg bg-black/70 px-3 py-2 text-sm">Resumed from {clock(resumedAt)}</p>
        )}
        <div className="controls">
          <div className="num flex items-center gap-3 text-[13px]">
            <span>{clock(time)}</span>
            <input
              type="range"
              aria-label="Seek"
              aria-valuetext={`${clock(time)} of ${clock(duration)}`}
              min={0}
              max={Math.max(1, Math.floor(duration))}
              value={Math.floor(time)}
              onChange={(event) => seek(Number(event.target.value))}
            />
            <span>{clock(duration)}</span>
          </div>
          <div className="-mx-2.5 flex items-center">
            <button type="button" className={button} aria-label={playing ? "Pause" : "Play"} onClick={toggle}>
              {playing ? <Pause size={22} /> : <Play size={22} />}
            </button>
            <button type="button" className={button} aria-label="Back 10 seconds" onClick={() => skip(-SKIP_SECONDS)}>
              <Rewind size={22} />
            </button>
            <button type="button" className={button} aria-label="Forward 10 seconds" onClick={() => skip(SKIP_SECONDS)}>
              <FastForward size={22} />
            </button>
            <button type="button" className={button} aria-label={muted ? "Turn sound on" : "Mute"} onClick={toggleMute}>
              {muted || volume === 0 ? <VolumeX size={22} /> : <Volume2 size={22} />}
            </button>
            <input
              type="range"
              aria-label="Volume"
              className="only-wide"
              style={{ width: 90 }}
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(event) => {
                if (!video.current) return;
                video.current.volume = Number(event.target.value);
                video.current.muted = false;
              }}
            />
            <button type="button" className="btn quiet only-wide" onClick={() => seek(0)}>
              Start over
            </button>
            <span className="grow" />
            <Choice
              label="Playback speed"
              value={speed}
              options={SPEEDS.map((value) => [value, `${value}×`])}
              onChange={(value) => {
                setSpeed(value);
                if (video.current) video.current.playbackRate = value;
              }}
            />
            {heights.length > 1 && (
              <Choice
                label="Picture quality"
                value={quality}
                options={[[0, "Auto"], ...heights.map((height): [number, string] => [height, `${height}p`])]}
                onChange={setQuality}
              />
            )}
            <button type="button" className={button} aria-label={full ? "Leave full screen" : "Full screen"} onClick={toggleFull}>
              {full ? <Minimize size={20} /> : <Maximize size={20} />}
            </button>
          </div>
        </div>
        {problem && (
          <div role="alert" className="cover">
            <div className="max-w-[480px]">
              <h2 className="h1 mb-2.5">{problem.title}</h2>
              <p className="mb-5 text-[#c9c9c9]">{problem.body}</p>
              <div className="flex flex-wrap justify-center gap-3">
                {problem.action === "retry" && (
                  <button type="button" className="btn main" onClick={retry}>
                    Try again
                  </button>
                )}
                <Link className={`btn ${problem.action === "film" ? "main" : "glass"}`} href={`/test/films/${film.id}`} replace>
                  Open the film page
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
