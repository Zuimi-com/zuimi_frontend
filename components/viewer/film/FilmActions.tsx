"use client";

import { Bell, Download, Gift, Heart, ListPlus, Share2 } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

import { errorText } from "@/lib/viewer/api";
import { useCommunityActions, useTracks } from "@/lib/viewer/community";
import { useLibrary, useLibraryActions } from "@/lib/viewer/queries";
import type { Film } from "@/lib/viewer/types";

import { shareLink } from "../share";
import GiftDialog from "./GiftDialog";
import ShareFilm from "./ShareFilm";
import PlaylistDialog from "./PlaylistDialog";

/** Everything a viewer can do with a film besides buying and watching it. */
export default function FilmActions({ film }: { film: Film }) {
  const library = useLibrary();
  const { setSaved } = useLibraryActions();
  const tracks = useTracks();
  const { track } = useCommunityActions();
  const [dialog, setDialog] = useState<"gift" | "playlist" | null>(null);
  const saved = library.savedIds.has(film.id);
  const tracked = tracks.items.some((item) => item.film.id === film.id);
  const failed = (error: unknown) => toast.error(errorText(error));

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn sm"
          aria-pressed={saved}
          disabled={library.isPending || setSaved.isPending}
          onClick={() =>
            setSaved.mutate(
              { filmId: film.id, saved: !saved },
              {
                onSuccess: () => toast.success(saved ? "Removed from favourites" : "Added to favourites"),
                onError: failed,
              },
            )
          }
        >
          <Heart size={18} fill={saved ? "#f12f7a" : "none"} color={saved ? "#f12f7a" : "currentColor"} />
          {saved ? "Favourite" : "Add to favourites"}
        </button>
        <button type="button" className="btn sm" onClick={() => setDialog("playlist")}>
          <ListPlus size={18} /> Playlist
        </button>
        <button type="button" className="btn sm" onClick={() => setDialog("gift")}>
          <Gift size={18} /> Gift
        </button>
        <ShareFilm film={film} />
        <button type="button" className="btn sm" onClick={() => void shareLink(film.title, `/test/films/${film.id}`)}>
          <Share2 size={18} /> Share
        </button>
        <button
          type="button"
          className="btn sm"
          aria-pressed={tracked}
          disabled={tracks.isPending || track.isPending}
          onClick={() =>
            track.mutate(
              { id: film.id, on: !tracked },
              {
                onSuccess: () => toast.success(tracked ? "You stopped tracking this film" : "You’ll hear about this film’s discussions"),
                onError: failed,
              },
            )
          }
        >
          <Bell size={18} fill={tracked ? "currentColor" : "none"} /> {tracked ? "Tracking" : "Track discussion"}
        </button>
        <button type="button" className="btn sm" disabled>
          <Download size={18} /> Offline download: coming soon
        </button>
      </div>
      {dialog === "gift" && <GiftDialog film={film} onClose={() => setDialog(null)} />}
      {dialog === "playlist" && <PlaylistDialog filmId={film.id} onClose={() => setDialog(null)} />}
    </>
  );
}
