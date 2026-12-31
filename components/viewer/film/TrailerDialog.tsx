"use client";

import { useState } from "react";

import type { Film } from "@/lib/viewer/types";

import { Dialog } from "../ui";

export default function TrailerDialog({ film, onClose }: { film: Film; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  return (
    <Dialog title={`${film.title} trailer`} onClose={onClose} roomy>
      {failed ? (
        // Some trailers live on another site, which only that site can play.
        <a className="btn main" href={film.trailer_url ?? undefined} target="_blank" rel="noreferrer">
          Open the trailer in a new tab
        </a>
      ) : (
        <video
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
