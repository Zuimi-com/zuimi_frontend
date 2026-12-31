"use client";

import { ImagePlus, X } from "lucide-react";
import { useRef } from "react";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

/** One picture, such as a receipt. onProblem says why a file cannot be used. */
export default function PictureField({
  value,
  onChange,
  onProblem,
}: {
  value: File | null;
  onChange: (file: File | null) => void;
  onProblem: (text: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  function choose(file: File | undefined) {
    if (!file) return;
    if (!TYPES.includes(file.type)) return onProblem("Choose a JPG, PNG or WebP picture.");
    if (file.size > MAX_BYTES) return onProblem("Choose a picture smaller than 5 MB.");
    onProblem("");
    onChange(file);
  }
  return (
    <div>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="Receipt or screenshot"
        accept={TYPES.join(",")}
        onChange={(event) => {
          choose(event.target.files?.[0]);
          // The same file can be chosen again after it was removed.
          event.target.value = "";
        }}
      />
      {value ? (
        <div className="note flex items-center gap-3">
          <span className="break grow">{value.name}</span>
          <button type="button" className="icon -my-2 -mr-2" aria-label="Remove picture" onClick={() => onChange(null)}>
            <X size={18} />
          </button>
        </div>
      ) : (
        <button type="button" className="btn sm" onClick={() => input.current?.click()}>
          <ImagePlus size={18} aria-hidden="true" /> Add a receipt or screenshot
        </button>
      )}
    </div>
  );
}
