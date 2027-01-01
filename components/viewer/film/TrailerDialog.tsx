"use client";

import { useEffect, useRef, useState } from "react";

import { followVideo } from "@/lib/viewer/insights";
import type { Film } from "@/lib/viewer/types";

import { Dialog } from "../ui";

export default function TrailerDialog({ film, onClose }: { film: Film; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  // The player is there from the start. If it fails, what was played until then still counts.
  useEffect(() => (video.current ? followVideo(video.current, "trailer", film.id) : undefined), [film.id]);
  return (
    <Dialog title={`${film.title} trailer`} onClose={onClose} roomy>
      {failed ? (
        // Some trailers live on another site, which only that site can play.
        <a className="btn main" href={film.trailer_url ?? undefined} target="_blank" rel="noreferrer">
          Open the trailer in a new tab
        </a>
      ) : (
        <video
          ref={video}
          className="aspect-video w-full rounded-lg bg-black"
          src={film.trailer_url ?? undefined}
          poster={film.wide_image ?? undefined}
          controls
          autoPlay
          playsInline
          onError={() => setFailed(true)}
        />
      )}
    </Dialog>
  );
}
