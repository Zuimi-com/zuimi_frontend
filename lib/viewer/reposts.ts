"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./api";
import type { Post, RepostSource, RepostStatus } from "./types";

type Share = { action: "undo" | "repost" } | { action: "quote"; body: string; spoiler: boolean };

/** Read only when the menu opens. All copies of a target share the same query. */
export function useRepost(source: RepostSource, open: boolean) {
  const client = useQueryClient();
  const path = `community/posts/repost/${source.kind}/${source.id}`;
  const queryKey = ["community", "repost", source.kind, source.id];
  const status = useQuery({
    queryKey,
    queryFn: () => api<RepostStatus>(path),
    enabled: open,
    staleTime: 0,
  });
  const publish = useMutation({
    mutationFn: async (input: Share): Promise<Post | void> => {
      if (input.action === "quote") {
        return api<Post>(path, { method: "POST", body: { body: input.body, spoiler: input.spoiler } });
      }
      if (input.action === "undo") return api<void>(path, { method: "DELETE" });
      return api<Post>(path, { method: "PUT", body: {} });
    },
    onSuccess: (_, input) => {
      if (input.action !== "quote") {
        client.setQueryData<RepostStatus>(queryKey, current => {
          if (!current) return current;
          const reposted = input.action === "repost";
          return { reposted, count: Math.max(0, current.count + Number(reposted) - Number(current.reposted)) };
        });
      }
      void client.invalidateQueries({ queryKey: ["community"] });
    },
  });
  return { status, publish };
}
