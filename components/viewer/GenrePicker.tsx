"use client";

import { useGenres } from "@/lib/viewer/queries";

import { Loaded } from "./ui";

export default function GenrePicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const genres = useGenres();
  return (
    <Loaded query={genres}>
      {(items) => (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Favourite genres">
          {items
            .filter((genre) => genre.is_active !== false)
            .map((genre) => {
              const on = value.includes(genre.id);
              return (
                <button
                  key={genre.id}
                  type="button"
                  className="chip"
                  aria-pressed={on}
                  onClick={() => onChange(on ? value.filter((id) => id !== genre.id) : [...value, genre.id])}
                >
                  {genre.name}
                </button>
              );
            })}
        </div>
      )}
    </Loaded>
  );
}
