"use client";

import { useId, useRef, useState } from "react";

export function FileUploadField({
  label,
  help,
  accept,
  file,
  onChange,
  maxMB,
  extensions,
  tutorial,
  disabled = false,
}: {
  label: string;
  help: string;
  accept: string;
  file: File | null;
  onChange: (file: File | null) => void;
  maxMB?: number;
  extensions: string[];
  tutorial?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  return (
    <div
      data-tutorial={tutorial}
      className="min-w-0 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4"
    >
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-slate-700"
      >
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="file"
        disabled={disabled}
        accept={accept}
        aria-describedby={`${id}-help`}
        aria-invalid={!!error}
        onChange={(event) => {
          const next = event.target.files?.[0];
          if (!next) return;
          const extension = next.name.split(".").pop()?.toLowerCase() || "";
          if (
            !extensions.includes(extension) ||
            next.size === 0 ||
            (maxMB && next.size > maxMB * 1024 * 1024)
          ) {
            setError(
              `Choose a non-empty ${extensions.join(", ").toUpperCase()} file${maxMB ? ` up to ${maxMB} MB` : ""}.`,
            );
            event.target.value = "";
            onChange(null);
            return;
          }
          setError("");
          onChange(next);
        }}
        className="block w-full min-w-0 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-100 file:px-3 file:py-2 file:font-semibold file:text-blue-700"
      />
      <p id={`${id}-help`} className="mt-2 text-xs leading-5 text-slate-500">
        {help}
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {file && (
        <div className="mt-3 flex items-start justify-between gap-2 text-sm">
          <p className="min-w-0 break-words text-slate-700">
            {file.name}
            <span className="block text-xs text-slate-500">
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </span>
          </p>
          <button
            type="button"
            disabled={disabled}
            aria-label={`Remove ${label.toLowerCase()}`}
            onClick={() => {
              onChange(null);
              setError("");
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="rounded px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
          >
            Remove
          </button>
        </div>
      )}
    </div>
  );
}
