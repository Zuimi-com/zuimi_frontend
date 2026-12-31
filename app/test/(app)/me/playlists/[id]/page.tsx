"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { FilmCard } from "@/components/viewer/film/FilmCard";
import { Dialog, FormError, Loaded } from "@/components/viewer/ui";
import { FormProblem, useForm } from "@/components/viewer/useForm";
import { errorText } from "@/lib/viewer/api";
import { useFilms, useLibrary, useLibraryActions, useOwnedIds } from "@/lib/viewer/queries";
import type { Film, Playlist } from "@/lib/viewer/types";

function RenameDialog({ playlist, onClose }: { playlist: Playlist; onClose: () => void }) {
  const { renamePlaylist } = useLibraryActions();
  const [name, setName] = useState(playlist.name);
  const form = useForm(async () => {
    if (!name.trim()) throw new FormProblem("Give the playlist a name.");
    await renamePlaylist.mutateAsync({ id: playlist.id, name: name.trim() });
    onClose();
  });
  return (
    <Dialog title="Rename playlist" onClose={onClose}>
      <form className="stack" onSubmit={form.submit}>
        <label className="field">
          Name
          <input className="input" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <FormError>{form.error}</FormError>
        <button className="btn main" disabled={form.busy}>
          {form.busy ? "Saving…" : "Save"}
        </button>
      </form>
    </Dialog>
  );
}

function DeleteDialog({ playlist, onClose }: { playlist: Playlist; onClose: () => void }) {
  const router = useRouter();
  const { deletePlaylist } = useLibraryActions();
  const form = useForm(async () => {
    await deletePlaylist.mutateAsync(playlist.id);
    router.replace("/test/me");
  });
  return (
    <Dialog title={`Delete ${playlist.name}?`} onClose={onClose}>
      <p className="mb-5">Only the playlist goes away. The films stay in your library.</p>
      <FormError>{form.error}</FormError>
      <div className="mt-2 grid grid-cols-2 gap-2.5">
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn main" disabled={form.busy} onClick={() => void form.submit()}>
          Delete
        </button>
      </div>
    </Dialog>
  );
}

function Details({ playlist, films }: { playlist: Playlist; films: Film[] }) {
  const { ids } = useOwnedIds();
  const { setInPlaylist } = useLibraryActions();
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const items = playlist.movie_ids.map((id) => films.find((film) => film.id === id)).filter((film) => film !== undefined);
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-2.5">
        <h1 className="h1 break grow basis-56">{playlist.name}</h1>
        <button type="button" className="btn sm" onClick={() => setDialog("rename")}>
          Rename
        </button>
        <button type="button" className="btn sm" onClick={() => setDialog("delete")}>
          Delete
        </button>
      </div>
      <div className="grid-films">
        {items.map((film) => (
          <div key={film.id} className="relative">
            <FilmCard film={film} owned={ids.has(film.id)} />
            <button
              type="button"
              className="icon absolute right-1.5 top-1.5 !bg-black/70 text-white"
              aria-label={`Remove ${film.title} from this playlist`}
              disabled={setInPlaylist.isPending}
              onClick={() =>
                setInPlaylist.mutate(
                  { playlistId: playlist.id, filmId: film.id, added: false },
                  { onError: (error) => toast.error(errorText(error)) },
                )
              }
            >
              <X size={18} />
            </button>
          </div>
        ))}
      </div>
      {!items.length && <p className="mut">Nothing in it yet. Open a film and choose Playlist to add it.</p>}
      {dialog === "rename" && <RenameDialog playlist={playlist} onClose={() => setDialog(null)} />}
      {dialog === "delete" && <DeleteDialog playlist={playlist} onClose={() => setDialog(null)} />}
    </>
  );
}

export default function PlaylistPage() {
  const { id } = useParams<{ id: string }>();
  const library = useLibrary();
  const films = useFilms();
  return (
    <div className="page">
      <Link className="link only-wide mb-2" href="/test/me">
        Back to my library
      </Link>
      <Loaded query={library}>
        {({ playlists }) => {
          const playlist = playlists.find((item) => item.id === id);
          if (!playlist) return <p className="mut">This playlist no longer exists.</p>;
          return <Loaded query={films}>{(items) => <Details playlist={playlist} films={items} />}</Loaded>;
        }}
      </Loaded>
    </div>
  );
}
