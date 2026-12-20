"use client";

import { useState } from "react";

import { errorText } from "@/lib/viewer/api";
import { useLibrary, useLibraryActions } from "@/lib/viewer/queries";

import { Dialog, FormError, Loaded } from "../ui";
import { FormProblem, useForm } from "../useForm";

/** Puts a film in playlists. Without a film it only creates a playlist. */
export default function PlaylistDialog({ filmId, onClose }: { filmId?: string; onClose: () => void }) {
  const library = useLibrary();
  const { createPlaylist, setInPlaylist } = useLibraryActions();
  const [name, setName] = useState("");
  const form = useForm(async () => {
    if (!name.trim()) throw new FormProblem("Give the playlist a name.");
    await createPlaylist.mutateAsync({ name: name.trim(), movie_ids: filmId ? [filmId] : [] });
    setName("");
    if (!filmId) onClose();
  });
  return (
    <Dialog title={filmId ? "Add to playlist" : "New playlist"} onClose={onClose}>
      {filmId && (
        <Loaded query={library}>
          {({ playlists }) => (
            <div className="mb-4 grid">
              {playlists.map((playlist) => (
                <label key={playlist.id} className="check">
                  <input
                    type="checkbox"
                    checked={playlist.movie_ids.includes(filmId)}
                    disabled={setInPlaylist.isPending}
                    onChange={(event) =>
                      setInPlaylist.mutate({ playlistId: playlist.id, filmId, added: event.target.checked })
                    }
                  />
                  <span className="grow break">{playlist.name}</span>
                  <span className="mut text-sm">
                    {playlist.movie_ids.length} {playlist.movie_ids.length === 1 ? "film" : "films"}
                  </span>
                </label>
              ))}
              {!playlists.length && <p className="mut">You have no playlists yet. Create your first one below.</p>}
            </div>
          )}
        </Loaded>
      )}
      <form className="flex items-end gap-2.5" onSubmit={form.submit}>
        <label className="field grow">
          {filmId ? "New playlist" : "Name"}
          <input className="input" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <button className="btn" disabled={form.busy}>
          {form.busy ? "Saving…" : "Create"}
        </button>
      </form>
      <div className="mt-3">
        <FormError>{form.error || (setInPlaylist.error && errorText(setInPlaylist.error))}</FormError>
      </div>
    </Dialog>
  );
}
