"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./api";
import type { Comment, CommunityProfile, Page, Post, ReportTarget, Target } from "./types";

const ROOT = "community";

export function usePages<T>(key: readonly unknown[], path: string, enabled = true) {
  const query = useInfiniteQuery({
    queryKey: [ROOT, ...key],
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<Page<T>>(`${path}${path.includes("?") ? "&" : "?"}page=${pageParam}`),
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
  });
  return { ...query, items: query.data?.pages.flatMap((page) => page.results) ?? [] };
}

export const useFeed = () => usePages<Post>(["posts", "feed"], "community/feed");
export const usePostsBy = (filter: "film" | "author", id: string) =>
  usePages<Post>(["posts", filter, id], `community/posts?${filter}=${id}`);
export const usePost = (id: string) =>
  useQuery({ queryKey: [ROOT, "post", id], queryFn: () => api<Post>(`community/posts/${id}`) });
export const useCommunityProfile = (id: string | undefined) =>
  useQuery({
    queryKey: [ROOT, "profile", id],
    enabled: Boolean(id),
    queryFn: () => api<CommunityProfile>(`community/profiles/${id}`),
  });

export const useComments = (thread: { film: string; post?: string; parent?: string }, enabled = true) => {
  const params = new URLSearchParams(
    Object.entries(thread).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
  return usePages<Comment>(["comments", thread.film, thread.post ?? "", thread.parent ?? ""], `community/comments?${params}`, enabled);
};

const targetPath = ({ kind, id }: Target) => `community/${kind === "post" ? "posts" : "comments"}/${id}`;

/** Shows the content of a hidden spoiler without changing anything on the server. */
export const revealSpoiler = <T extends Post | Comment>(target: Target) =>
  api<T>(`${targetPath(target)}?reveal_spoilers=true`);

export function useCommunityActions() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: [ROOT] });
  const call = <V>(run: (input: V) => Promise<unknown>) => ({ mutationFn: run, onSuccess: refresh });

  return {
    like: useMutation(
      call(({ target, on }: { target: Target; on: boolean }) =>
        api(`${targetPath(target)}/like`, { method: on ? "PUT" : "DELETE", body: {} }),
      ),
    ),
    remove: useMutation(call((target: Target) => api(targetPath(target), { method: "DELETE" }))),
    follow: useMutation(
      call(({ id, on }: { id: string; on: boolean }) =>
        api(`community/profiles/${id}/follow`, { method: on ? "PUT" : "DELETE", body: {} }),
      ),
    ),
    block: useMutation(
      call(({ id, on }: { id: string; on: boolean }) =>
        api(`community/profiles/${id}/block`, { method: on ? "PUT" : "DELETE", body: {} }),
      ),
    ),
    track: useMutation(
      call(({ id, on }: { id: string; on: boolean }) =>
        api(`community/tracks/${id}/interest`, { method: on ? "PUT" : "DELETE", body: {} }),
      ),
    ),
    comment: useMutation(
      call((body: { film: string; post?: string; parent?: string; body: string; spoiler: boolean }) =>
        api<Comment>("community/comments", { method: "POST", body }),
      ),
    ),
    report: useMutation(
      call(({ target, reason, details }: { target: ReportTarget; reason: string; details: string }) =>
        api("community/reports", { method: "POST", body: { [target.kind]: target.id, reason, details } }),
      ),
    ),
    savePost: useMutation({
      mutationFn: ({ id, ...body }: { id?: string; film?: string; title: string; body: string; spoiler: boolean }) =>
        api<Post>(id ? `community/posts/${id}` : "community/posts", { method: id ? "PATCH" : "POST", body }),
      onSuccess: refresh,
    }),
  };
}

export const REPORT_REASONS: Record<string, string> = {
  abuse: "Abuse or harassment",
  hate: "Hateful targeting",
  spam: "Spam",
  piracy: "Piracy",
  impersonation: "Impersonation",
  manipulation: "Coordinated manipulation",
  spoiler: "Unmarked spoiler",
  unrelated: "Unrelated content",
};

export type Track = { id: string; film: { id: string; title: string; poster_image: string | null }; created_at: string };
export const useTracks = () => usePages<Track>(["tracks"], "community/tracks");
