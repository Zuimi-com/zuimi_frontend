"use client";

import { FileUploadField } from "@/components/admin/FileUploadField";
import { useAdminTutorial } from "@/components/admin/tutorials/AdminTutorialProvider";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { hasAdminPermission } from "@/features/dashboard/permissions";
import { useGetMovies, useUpdateMovieWideImage } from "@/features/dashboard/service/movies";
import { isAxiosError } from "axios";
import { ImageIcon, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";

function errorMessage(error: unknown) {
  const data = isAxiosError<Record<string, unknown>>(error) ? error.response?.data : undefined;
  const text = data && typeof data === "object" ? Object.values(data).flat().join(" ") : "";
  return text || "The image could not be saved. Please try again.";
}

/** Adds, replaces or removes the desktop image of films that are already saved. */
export default function FilmWideImages() {
  const { admin } = useAdminAuth();
  const { isPlayback } = useAdminTutorial();
  const canManage = hasAdminPermission(admin, "catalog", "manage");
  const enabled = canManage && !isPlayback;
  const movies = useGetMovies(enabled);
  const update = useUpdateMovieWideImage();
  const [movieId, setMovieId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);

  const sorted = useMemo(
    () =>
      [...(movies.data || [])].sort(
        (a, b) => Number(Boolean(a.wide_image)) - Number(Boolean(b.wide_image)) || a.title.localeCompare(b.title),
      ),
    [movies.data],
  );
  const selected = sorted.find((movie) => movie.id === movieId);
  const missing = sorted.filter((movie) => !movie.wide_image).length;

  if (!enabled) return null;

  const resetFile = () => {
    setFile(null);
    setFileKey((key) => key + 1);
  };

  const save = async (nextFile: File | null) => {
    if (!selected || update.isPending) return;
    try {
      await update.mutateAsync({ movieId: selected.id, file: nextFile });
      toast.success(nextFile ? "Wide image saved" : "Wide image removed");
      resetFile();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <section className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-4 py-5 sm:px-6">
        <h2 className="text-xl font-semibold text-slate-900">Wide images for desktop</h2>
        <p className="mt-1 text-sm text-slate-600">
          The website shows this landscape image behind a film on large screens. Films without one show their poster
          instead.
        </p>
      </div>
      {movies.isError ? (
        <p role="alert" className="p-6 text-sm text-red-700">
          Films could not load. Refresh the page to try again.
        </p>
      ) : (
        <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-2">
          <div className="space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Film</span>
              <select
                value={movieId}
                disabled={movies.isPending || update.isPending}
                onChange={(event) => {
                  setMovieId(event.target.value);
                  resetFile();
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">{movies.isPending ? "Loading films…" : "Select a film"}</option>
                {sorted.map((movie) => (
                  <option key={movie.id} value={movie.id}>
                    {movie.title}
                    {movie.wide_image ? "" : " (no wide image)"}
                  </option>
                ))}
              </select>
            </label>
            {!movies.isPending && (
              <p className="text-sm text-slate-600">
                {missing === 0
                  ? "Every film has a wide image."
                  : `${missing} of ${sorted.length} ${sorted.length === 1 ? "film" : "films"} still ${missing === 1 ? "needs" : "need"} a wide image.`}
              </p>
            )}
            {selected && (
              <>
                <FileUploadField
                  key={fileKey}
                  maxMB={10}
                  extensions={["jpg", "jpeg", "png", "webp"]}
                  label={selected.wide_image ? "Replace wide image" : "Wide image"}
                  help="Landscape, 1920 × 1080 works best (at least 1280 wide). JPG, PNG, or WEBP • Max 10MB"
                  accept="image/jpeg,image/png,image/webp"
                  file={file}
                  onChange={setFile}
                  disabled={update.isPending}
                />
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={!file || update.isPending}
                    onClick={() => void save(file)}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {update.isPending ? "Saving…" : "Save wide image"}
                  </button>
                  {selected.wide_image && (
                    <button
                      type="button"
                      disabled={update.isPending}
                      onClick={() => {
                        if (window.confirm(`Remove the wide image from “${selected.title}”?`)) void save(null);
                      }}
                      className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-700">Current image</p>
            {selected?.wide_image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={selected.wide_image}
                alt={`Wide image for ${selected.title}`}
                className="aspect-video w-full rounded-xl border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500">
                <ImageIcon className="h-8 w-8 text-slate-400" />
                {selected ? "No wide image yet" : "Select a film to see its image"}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
