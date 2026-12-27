"use client";

import { Bookmark } from "lucide-react";
import toast from "react-hot-toast";

import { errorText } from "@/lib/viewer/api";
import { useLibrary, useLibraryActions } from "@/lib/viewer/queries";
import type { Film } from "@/lib/viewer/types";

export default function SaveFilm({ film }: { film: Film }) {
  const library = useLibrary();
  const { setSaved } = useLibraryActions();
  const saved = library.savedIds.has(film.id);
  const label = saved ? `Remove ${film.title} from favourites` : `Add ${film.title} to favourites`;

  if (!library.isSuccess) return null;
  return (
    <button
      type="button"
      className="save-film"
      aria-pressed={saved}
      title={label}
      aria-label={label}
      disabled={setSaved.isPending}
      onClick={() => setSaved.mutate(
        { filmId: film.id, saved: !saved },
        {
          onError: error => toast.error(errorText(error)),
          onSuccess: result => toast.success(result.saved ? "Added to favourites" : "Removed from favourites"),
        },
      )}
    >
      <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
