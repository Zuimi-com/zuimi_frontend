import axios from "axios";
import { axiosInstance } from "@/lib/axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type Movie = {
  id: string;
  title: string;
  description: string | null;
  price: string;
  duration: number;
  genre: string | null;
  director: string | null;
  cast: string | null;
  rating: string | null;
  language: string | null;
  release_date: string;
  poster_image: string | null;
  wide_image: string | null;
  movie_title_svg: string | null;
  trailer_url: string | null;
  producer: string;
  copies_sold: number;
};

export type MediaRendition = {
  id: string;
  label: string;
  width: number;
  height: number;
  video_bitrate_kbps: number;
  audio_bitrate_kbps: number;
  playlist_path: string;
  created_at: string;
};

export type MediaManifest = {
  id: string;
  protocol: "hls" | "dash";
  manifest_path: string;
  is_active: boolean;
  forensic_variants: boolean;
  created_at: string;
};

export type ProcessingJob = {
  id: string;
  asset: string;
  status: "queued" | "running" | "completed" | "failed";
  attempts: number;
  error_message: string;
  log: string;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  updated_at: string;
};

export type MovieAsset = {
  id: string;
  movie: string;
  movie_title: string;
  source_filename: string;
  source_checksum: string;
  source_size_bytes: number;
  source_duration_seconds: number | null;
  status: "uploaded" | "processing" | "ready" | "failed";
  is_streamable: boolean;
  failure_reason: string;
  latest_job: ProcessingJob | null;
  /** A processed version exists that viewers are not watching yet. */
  has_pending_version: boolean;
  can_publish: boolean;
  renditions: MediaRendition[];
  manifests: MediaManifest[];
  created_at: string;
  updated_at: string;
};

export type CreateMoviePayload = {
  draft_id?: string;
  title: string;
  description?: string;
  price: string;
  duration: number;
  genre?: string;
  director?: string;
  cast?: string;
  director_id?: string;
  genre_ids?: string[];
  actor_ids?: string[];
  rating?: string;
  language?: string;
  release_date: string;
  poster_file?: File;
  wide_image_file?: File;
  title_svg_file?: File;
  trailer_file?: File;
  producer: string;
};

const MOVIES_ENDPOINT = "/movies/";
const MOVIE_UPLOAD_ENDPOINT = "/movies/upload/";
const ASSETS_ENDPOINT = "/movies/admin/media/assets/";
const DIRECT_UPLOAD_INTENTS_ENDPOINT = "/movies/admin/media/direct-upload-intents/";
const DIRECT_UPLOAD_COMPLETIONS_ENDPOINT = "/movies/admin/media/direct-upload-completions/";
// Cloudinary chunked uploads need chunks of at least 5 MB (except the last).
const DIRECT_UPLOAD_CHUNK_BYTES = 20 * 1024 * 1024;
// Cloudinary rejects signatures older than an hour and checks every chunk.
const DIRECT_UPLOAD_RESIGN_AFTER_MS = 45 * 60 * 1000;
const DIRECT_UPLOAD_CHUNK_ATTEMPTS = 3;

type AssetUploadResult = {
  asset: MovieAsset;
  processing_job: ProcessingJob;
};

type DirectUploadIntent = {
  intent_id: string;
  upload_url: string;
  expires_at: string;
  fields: Record<string, string | number>;
};

function randomUploadId() {
  // crypto.randomUUID only exists in secure contexts; the dashboard is also
  // opened over plain http on a LAN during development.
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function withChunkRetries<T>(send: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await send();
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      const retryable = status === undefined || status >= 500;
      if (!retryable || attempt >= DIRECT_UPLOAD_CHUNK_ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }
}

/**
 * Upload a source video straight from the browser to Cloudinary in chunks,
 * so multi-gigabyte films never pass through the Next.js proxy or Django.
 * Returns null when the backend has no Cloudinary configured (local dev).
 */
async function uploadSourceDirect(
  movieId: string,
  sourceFile: File,
  onProgress?: (percent: number) => void,
): Promise<AssetUploadResult | null> {
  let intent: DirectUploadIntent;
  try {
    const res = await axiosInstance.post<DirectUploadIntent>(DIRECT_UPLOAD_INTENTS_ENDPOINT, {
      movie_id: movieId,
      kind: "source",
      file_name: sourceFile.name,
      size_bytes: sourceFile.size,
    });
    intent = res.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 503) return null;
    throw error;
  }

  const uploadId = randomUploadId();
  let signedAt = Date.now();
  for (let start = 0; start < sourceFile.size; start += DIRECT_UPLOAD_CHUNK_BYTES) {
    if (Date.now() - signedAt > DIRECT_UPLOAD_RESIGN_AFTER_MS) {
      const refreshed = await axiosInstance.post<DirectUploadIntent>(
        `${DIRECT_UPLOAD_INTENTS_ENDPOINT}${intent.intent_id}/signature/`,
      );
      intent = refreshed.data;
      signedAt = Date.now();
    }

    const end = Math.min(start + DIRECT_UPLOAD_CHUNK_BYTES, sourceFile.size);
    const body = new FormData();
    Object.entries(intent.fields).forEach(([key, value]) => body.append(key, String(value)));
    body.append("file", sourceFile.slice(start, end), sourceFile.name);

    await withChunkRetries(() =>
      // Plain axios: Cloudinary must not receive the dashboard's cookies.
      axios.post(intent.upload_url, body, {
        headers: {
          "X-Unique-Upload-Id": uploadId,
          "Content-Range": `bytes ${start}-${end - 1}/${sourceFile.size}`,
        },
        onUploadProgress: (event) => {
          if (!onProgress || !sourceFile.size) return;
          const sent = Math.min(event.loaded, end - start);
          onProgress(Math.min(100, Math.round(((start + sent) / sourceFile.size) * 100)));
        },
      }),
    );
  }

  const completion = await axiosInstance.post<AssetUploadResult>(DIRECT_UPLOAD_COMPLETIONS_ENDPOINT, {
    intent_id: intent.intent_id,
    public_id: String(intent.fields.public_id),
    size_bytes: sourceFile.size,
  });
  return completion.data;
}

export const useGetMovies = (enabled = true) => {
  return useQuery({
    queryKey: ["movies"],
    enabled,
    queryFn: async () => {
      const res = await axiosInstance.get<Movie[]>(MOVIES_ENDPOINT);
      return res.data;
    },
  });
};

/** Sets or replaces a saved film's wide image; a null file removes it. */
export const useUpdateMovieWideImage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ movieId, file }: { movieId: string; file: File | null }) => {
      const url = `/movies/admin/movies/${movieId}/wide-image/`;
      if (!file) return (await axiosInstance.delete<Movie>(url)).data;
      const formData = new FormData();
      formData.append("wide_image_file", file);
      return (await axiosInstance.put<Movie>(url, formData)).data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["movies"] }),
  });
};

export const useCreateMovie = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateMoviePayload) => {
      const formData = new FormData();
      formData.append("title", payload.title);
      formData.append("release_date", payload.release_date);
      formData.append("duration", String(payload.duration));
      formData.append("price", payload.price);
      formData.append("producer", payload.producer);

      const optionalTextFields: Array<[string, string | undefined]> = [
        ["draft_id", payload.draft_id],
        ["description", payload.description],
        ["genre", payload.genre],
        ["director", payload.director],
        ["cast", payload.cast],
        ["director_id", payload.director_id],
        ["rating", payload.rating],
        ["language", payload.language],
      ];
      optionalTextFields.forEach(([key, value]) => {
        if (value) formData.append(key, value);
      });

      payload.genre_ids?.forEach((id) => formData.append("genre_ids", id));
      payload.actor_ids?.forEach((id) => formData.append("actor_ids", id));

      if (payload.poster_file) formData.append("poster_file", payload.poster_file);
      if (payload.wide_image_file) formData.append("wide_image_file", payload.wide_image_file);
      if (payload.title_svg_file) formData.append("title_svg_file", payload.title_svg_file);
      if (payload.trailer_file) formData.append("trailer_file", payload.trailer_file);

      const res = await axiosInstance.post<Movie>(MOVIE_UPLOAD_ENDPOINT, formData);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["movies"] });
      queryClient.invalidateQueries({ queryKey: ["movie-drafts"] });
    },
  });
};

export const useGetMovieAssets = (enabled = true) => {
  return useQuery({
    queryKey: ["movie-assets"],
    enabled,
    queryFn: async () => {
      const res = await axiosInstance.get<MovieAsset[]>(ASSETS_ENDPOINT);
      return res.data;
    },
    refetchInterval: enabled ? 10000 : false,
  });
};

export const useUploadMovieAsset = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      movieId,
      sourceFile,
      onProgress,
    }: {
      movieId: string;
      sourceFile: File;
      onProgress?: (percent: number) => void;
    }) => {
      const direct = await uploadSourceDirect(movieId, sourceFile, onProgress);
      if (direct) return direct;

      // Fallback when Cloudinary is not configured: upload through Django.
      const formData = new FormData();
      formData.append("movie", movieId);
      formData.append("source_file", sourceFile);

      const res = await axiosInstance.post<AssetUploadResult>(ASSETS_ENDPOINT, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        onUploadProgress: (event) => {
          if (!onProgress) return;
          const total = event.total || sourceFile.size;
          if (!total) return;
          onProgress(Math.min(100, Math.round((event.loaded / total) * 100)));
        },
      });

      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["movie-assets"] });
    },
  });
};

export const useProcessMovieAssetJob = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (jobId: string) => {
      const res = await axiosInstance.post<ProcessingJob>(
        `/movies/admin/media/jobs/${jobId}/process/`,
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["movie-assets"] });
    },
  });
};

export const useRetryMovieAssetProcessing = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assetId: string) => {
      const res = await axiosInstance.post<ProcessingJob>(
        `/movies/admin/media/assets/${assetId}/retry-processing/`,
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["movie-assets"] });
    },
  });
};

export const usePublishMovieAsset = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assetId: string) => {
      const res = await axiosInstance.post<MovieAsset>(
        `/movies/admin/media/assets/${assetId}/publish/`,
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["movie-assets"] });
    },
  });
};

export const useUnpublishMovieAsset = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assetId: string) => {
      const res = await axiosInstance.post<MovieAsset>(
        `/movies/admin/media/assets/${assetId}/unpublish/`,
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["movie-assets"] });
    },
  });
};

export type MovieDraft<T> = { id: string; metadata: T; updated_at: string };

export const useGetMovieDrafts = <T,>(enabled: boolean) =>
  useQuery({
    queryKey: ["movie-drafts"],
    enabled,
    queryFn: async () => (await axiosInstance.get<MovieDraft<T>[]>("/movies/admin/drafts/")).data,
  });

export const useSaveMovieDraft = <T,>() => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, metadata }: { id?: string; metadata: T }) => {
      const path = "/movies/admin/drafts/";
      const response = id
        ? await axiosInstance.put<MovieDraft<T>>(`${path}${id}/`, { metadata })
        : await axiosInstance.post<MovieDraft<T>>(path, { metadata });
      return response.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["movie-drafts"] }),
  });
};
