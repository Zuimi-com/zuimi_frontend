"use client";

import {
  CatalogGenre,
  CatalogProducer,
  CatalogProfile,
  useGetActors,
  useGetDirectors,
  useGetGenres,
  useGetProducers,
} from "@/features/dashboard/service/movie-catalog";
import {
  Movie,
  MovieAsset,
  useCreateMovie,
  useGetMovieDrafts,
  useSaveMovieDraft,
  useGetMovieAssets,
  useGetMovies,
  useProcessMovieAssetJob,
  usePublishMovieAsset,
  useRetryMovieAssetProcessing,
  useUnpublishMovieAsset,
  useUploadMovieAsset,
} from "@/features/dashboard/service/movies";
import { extractDate } from "@/lib/utils";
import {
  CheckCircle2,
  CircleOff,
  Clock3,
  FileVideo,
  Loader2,
  Play,
  RefreshCcw,
  Send,
  Upload,
  Video,
  XCircle,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { hasAdminPermission } from "@/features/dashboard/permissions";
import Link from "next/link";
import { useAdminTutorial } from "@/components/admin/tutorials/AdminTutorialProvider";

type MovieFormState = {
  title: string;
  description: string;
  releaseDate: string;
  duration: string;
  price: string;
  producer: string;
  directorId: string;
  genreIds: string[];
  actorIds: string[];
  rating: string;
  language: string;
  posterFile: File | null;
  titleSvgFile: File | null;
  trailerFile: File | null;
};

type DraftMetadata = Omit<MovieFormState, "posterFile" | "titleSvgFile" | "trailerFile">;

const FILM_LANGUAGES = [
  "English", "Yoruba", "Igbo", "Hausa", "Nigerian Pidgin", "Arabic",
  "French", "Portuguese", "Spanish", "Swahili", "Other",
];
const SYNOPSIS_LIMIT = 2000;

const initialMovieForm: MovieFormState = {
  title: "",
  description: "",
  releaseDate: "",
  duration: "",
  price: "0.00",
  producer: "",
  directorId: "",
  genreIds: [],
  actorIds: [],
  rating: "",
  language: "English",
  posterFile: null,
  titleSvgFile: null,
  trailerFile: null,
};

const getErrorMessage = (error: unknown): string => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const err = error as {
      response?: {
        data?: Record<string, unknown>;
      };
      message?: string;
    };
    const serverMessage = err.response?.data
      ? Object.values(err.response.data).flat().join(" ")
      : "";
    return serverMessage || err.message || "Request failed";
  }
  return "Request failed";
};

const statusStyles: Record<MovieAsset["status"], string> = {
  uploaded: "bg-sky-100 text-sky-700",
  processing: "bg-amber-100 text-amber-700",
  ready: "bg-emerald-100 text-emerald-700",
  failed: "bg-red-100 text-red-700",
};

const statusIcons: Record<MovieAsset["status"], React.ReactNode> = {
  uploaded: <Clock3 className="h-3.5 w-3.5" />,
  processing: <Loader2 className="h-3.5 w-3.5 animate-spin" />,
  ready: <CheckCircle2 className="h-3.5 w-3.5" />,
  failed: <XCircle className="h-3.5 w-3.5" />,
};

function MultiSelect({
  label,
  value,
  options,
  getLabel,
  onChange,
  tutorial,
  disabled = false,
}: {
  label: string;
  value: string[];
  options: Array<CatalogGenre | CatalogProfile>;
  getLabel: (option: CatalogGenre | CatalogProfile) => string;
  onChange: (value: string[]) => void;
  tutorial?: string;
  disabled?: boolean;
}) {
  const [search, setSearch] = useState("");
  const visible = options.filter((option) =>
    getLabel(option).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <fieldset
      data-tutorial={tutorial}
      disabled={disabled}
      className="min-w-0 rounded-xl border border-slate-200 p-4"
    >
      <legend className="px-1 text-sm font-semibold text-slate-700">
        {label}{" "}
        <span className="font-normal text-slate-500">
          · {value.length} selected
        </span>
      </legend>
      <input
        type="search"
        aria-label={`Search ${label.toLowerCase()}`}
        placeholder={`Search ${label.toLowerCase()}…`}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="mb-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-blue-500"
      />
      <div className="max-h-40 space-y-1 overflow-y-auto">
        {visible.map((option) => (
          <label
            key={option.id}
            className="flex cursor-pointer items-center gap-3 rounded-lg p-2 text-sm text-slate-700 hover:bg-blue-50"
          >
            <input
              type="checkbox"
              checked={value.includes(option.id)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...value, option.id]
                    : value.filter((id) => id !== option.id),
                )
              }
              className="h-4 w-4 accent-blue-600"
            />
            {getLabel(option)}
          </label>
        ))}
        {visible.length === 0 && (
          <p className="p-2 text-sm text-slate-500">
            {options.length
              ? "No matches. Try another name."
              : `No ${label.toLowerCase()} available yet.`}
          </p>
        )}
      </div>
    </fieldset>
  );
}

function FileUploadField({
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

function AssetStatusBadge({ asset }: { asset: MovieAsset }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[asset.status]}`}
    >
      {statusIcons[asset.status]}
      {asset.is_streamable
        ? "Published"
        : {
            uploaded: "Waiting to process",
            processing: "Preparing video",
            ready: "Ready to publish",
            failed: "Needs attention",
          }[asset.status]}
    </span>
  );
}

function AssetActions({
  asset,
  isBusy,
  canManage,
  canPublish,
  onProcess,
  onRetry,
  onPublish,
  onUnpublish,
}: {
  asset: MovieAsset;
  isBusy: boolean;
  canManage: boolean;
  canPublish: boolean;
  onProcess: () => void;
  onRetry: () => void;
  onPublish: () => void;
  onUnpublish: () => void;
}) {
  const latestJob = asset.latest_job;
  const canProcess =
    asset.status !== "failed" &&
    (latestJob?.status === "queued" || latestJob?.status === "failed");

  return (
    <div className="flex flex-wrap justify-end gap-2">
      {canManage && canProcess && (
        <button
          data-tutorial="movie-asset-prepare"
          type="button"
          onClick={onProcess}
          disabled={isBusy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
        >
          {isBusy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          Prepare video
        </button>
      )}

      {canManage && asset.status === "failed" && (
        <button
          data-tutorial="movie-asset-retry"
          type="button"
          onClick={onRetry}
          disabled={isBusy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-100 disabled:opacity-50"
        >
          <RefreshCcw className="h-3.5 w-3.5" />
          Retry processing
        </button>
      )}

      {canPublish && asset.status === "ready" &&
        (asset.is_streamable ? (
          <button
            data-tutorial="movie-asset-unpublish"
            type="button"
            onClick={onUnpublish}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <CircleOff className="h-3.5 w-3.5" />
            Unpublish
          </button>
        ) : (
          <button
            data-tutorial="movie-asset-publish"
            type="button"
            onClick={onPublish}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Publish
          </button>
        ))}
    </div>
  );
}


const TUTORIAL_MOVIE: Movie = {
  id: "tutorial-movie",
  title: "The Lagos Signal",
  description: "A local tutorial movie that is never sent to the server.",
  price: "4.99",
  duration: 102,
  genre: "Drama",
  director: "Tutorial Director",
  cast: "Tutorial Actor",
  rating: "PG-13",
  language: "English",
  release_date: "2026-09-30",
  poster_image: null,
  movie_title_svg: null,
  trailer_url: null,
  producer: "tutorial-producer",
  copies_sold: 0,
};

const TUTORIAL_PRODUCER: CatalogProducer = {
  id: "tutorial-producer",
  full_name: "Tutorial Producer",
  email: "producer@example.com",
  phone_number: null,
  is_active: true,
  status: "active",
  created_at: "2026-09-30T00:00:00Z",
  updated_at: "2026-09-30T00:00:00Z",
};

const TUTORIAL_DIRECTOR: CatalogProfile = {
  id: "tutorial-director",
  full_name: "Tutorial Director",
  bio: "Used only during tutorial playback.",
  profile_image: null,
  is_active: true,
  status: "active",
  created_at: "2026-09-30T00:00:00Z",
  updated_at: "2026-09-30T00:00:00Z",
};

const TUTORIAL_ACTOR: CatalogProfile = {
  ...TUTORIAL_DIRECTOR,
  id: "tutorial-actor",
  full_name: "Tutorial Actor",
};

const TUTORIAL_GENRE: CatalogGenre = {
  id: "tutorial-genre",
  name: "Drama",
  description: "Used only during tutorial playback.",
  is_active: true,
  status: "active",
  created_at: "2026-09-30T00:00:00Z",
  updated_at: "2026-09-30T00:00:00Z",
};

export default function MovieUploadSection() {
  const [step, setStep] = useState<"details" | "video">("details");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [assetSearch, setAssetSearch] = useState("");
  const [assetFilter, setAssetFilter] = useState("all");
  const [movieFileKey, setMovieFileKey] = useState(0);
  const [sourceFileKey, setSourceFileKey] = useState(0);
  const videoHeading = useRef<HTMLHeadingElement>(null);
  const queueHeading = useRef<HTMLHeadingElement>(null);
  const [draftId, setDraftId] = useState<string>();
  const [movieForm, setMovieForm] = useState<MovieFormState>(initialMovieForm);
  const [selectedMovieId, setSelectedMovieId] = useState("");
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [activeActionId, setActiveActionId] = useState<string | null>(null);
  const { isPlayback, demoState } = useAdminTutorial();
  const { admin } = useAdminAuth();
  const canManage = hasAdminPermission(admin, "catalog", "manage");
  const canPublish = hasAdminPermission(admin, "publish", "manage");
  const canViewProducers = hasAdminPermission(admin, "producers");

  const moviesQuery = useGetMovies(!isPlayback);
  const assetsQuery = useGetMovieAssets(!isPlayback);
  const directorsQuery = useGetDirectors(!isPlayback && canManage);
  const actorsQuery = useGetActors(!isPlayback && canManage);
  const genresQuery = useGetGenres(!isPlayback && canManage);
  const producersQuery = useGetProducers(!isPlayback && canManage && canViewProducers);

  const createMovie = useCreateMovie();
  const drafts = useGetMovieDrafts<Partial<DraftMetadata>>(!isPlayback && canManage);
  const saveDraft = useSaveMovieDraft<DraftMetadata>();
  const uploadAsset = useUploadMovieAsset();
  const processJob = useProcessMovieAssetJob();
  const retryAsset = useRetryMovieAssetProcessing();
  const publishAsset = usePublishMovieAsset();
  const unpublishAsset = useUnpublishMovieAsset();

  const sortedMovies = useMemo(
    () =>
      isPlayback
        ? [TUTORIAL_MOVIE]
        : [...(moviesQuery.data || [])].sort((a, b) =>
            a.title.localeCompare(b.title),
          ),
    [isPlayback, moviesQuery.data],
  );

  const directors = useMemo(
    () =>
      isPlayback
        ? [TUTORIAL_DIRECTOR]
        : (directorsQuery.data || []).filter((item) => item.is_active),
    [directorsQuery.data, isPlayback],
  );

  const actors = useMemo(
    () =>
      isPlayback
        ? [TUTORIAL_ACTOR]
        : (actorsQuery.data || []).filter((item) => item.is_active),
    [actorsQuery.data, isPlayback],
  );

  const genres = useMemo(
    () =>
      isPlayback
        ? [TUTORIAL_GENRE]
        : (genresQuery.data || []).filter((item) => item.is_active),
    [genresQuery.data, isPlayback],
  );

  const producers = useMemo(
    () =>
      isPlayback
        ? [TUTORIAL_PRODUCER]
        : (producersQuery.data || []).filter((item) => item.is_active),
    [isPlayback, producersQuery.data],
  );

  const tutorialAsset = useMemo<MovieAsset>(() => {
    const failed = demoState === "asset-failed" || demoState === "asset-failed-open";
    const published = demoState === "asset-published";
    const ready = demoState === "asset-ready" || published;
    const status: MovieAsset["status"] = failed
      ? "failed"
      : ready
        ? "ready"
        : "uploaded";
    return {
      id: "tutorial-asset",
      movie: TUTORIAL_MOVIE.id,
      movie_title: TUTORIAL_MOVIE.title,
      source_filename: "lagos-signal-master.mp4",
      source_checksum: "tutorial-checksum",
      source_size_bytes: 734003200,
      sou