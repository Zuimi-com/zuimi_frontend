"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { api } from "./api";
import type {
  AppNotification,
  Film,
  Friend,
  FriendRequest,
  Genre,
  Library,
  Ownership,
  PendingTransfer,
  Playlist,
  Profile,
  Transaction,
  Wallet,
} from "./types";

export const keys = {
  films: ["films"],
  recommended: ["recommended"],
  owned: ["owned"],
  library: ["library"],
  profile: ["profile"],
  wallet: ["wallet"],
  transactions: ["wallet", "transactions"],
  pending: ["wallet", "pending"],
  friends: ["friends"],
  friendRequests: ["friends", "requests"],
  notifications: ["notifications"],
  genres: ["genres"],
  community: ["community"],
} as const;

const get = <T>(path: string) => () => api<T>(path);

export const useFilms = () => useQuery({ queryKey: keys.films, queryFn: get<Film[]>("movies"), staleTime: 60_000 });
export const useRecommended = () =>
  useQuery({ queryKey: keys.recommended, queryFn: get<Film[]>("movies/recommendations?limit=20"), staleTime: 60_000 });
export const useGenres = () =>
  useQuery({ queryKey: keys.genres, queryFn: get<Genre[]>("movies/genres"), staleTime: 300_000 });
export const useProfile = () => useQuery({ queryKey: keys.profile, queryFn: get<Profile>("user/profile") });
export const useWallet = () => useQuery({ queryKey: keys.wallet, queryFn: get<Wallet>("wallet") });
export const useTransactions = () =>
  useQuery({ queryKey: keys.transactions, queryFn: get<Transaction[]>("wallet/transactions") });
export const usePendingTransfers = () =>
  useQuery({
    queryKey: keys.pending,
    queryFn: get<{ incoming: PendingTransfer[]; outgoing: PendingTransfer[] }>("wallet/transfer/pending"),
  });
export const useFriends = () => useQuery({ queryKey: keys.friends, queryFn: get<Friend[]>("wallet/friends") });
export const useFriendRequests = () =>
  useQuery({
    queryKey: keys.friendRequests,
    queryFn: get<{ incoming: FriendRequest[]; outgoing: FriendRequest[] }>("wallet/friends/requests"),
  });
export const useNotifications = () =>
  useQuery({
    queryKey: keys.notifications,
    queryFn: get<{ unread_count: number; results: AppNotification[] }>("notifications?limit=100"),
    refetchInterval: 60_000,
  });
export const useCommunityUnread = () =>
  useQuery({
    queryKey: [...keys.community, "unread"],
    queryFn: get<{ count: number }>("community/notifications/unread-count"),
    refetchInterval: 60_000,
  });

/** One film. Falls back to the film list so a page opened from a card appears at once. */
export function useFilm(id: string) {
  const client = useQueryClient();
  return useQuery({
    queryKey: ["film", id],
    queryFn: get<Film>(`movies/${id}`),
    placeholderData: () => client.getQueryData<Film[]>(keys.films)?.find((film) => film.id === id),
  });
}

export function useOwnedIds() {
  const owned = useQuery({ queryKey: keys.owned, queryFn: get<Ownership[]>("movies/my-purchases") });
  const ids = useMemo(() => new Set((owned.data ?? []).map((item) => item.movie)), [owned.data]);
  return { ...owned, ids };
}

export function useLibrary() {
  const library = useQuery({ queryKey: keys.library, queryFn: get<Library>("movies/library") });
  const savedIds = useMemo(() => new Set(library.data?.saved_movie_ids ?? []), [library.data]);
  return { ...library, savedIds, playlists: library.data?.playlists ?? [] };
}

const withPlaylist = (library: Library | undefined, playlist: Playlist): Library => {
  const current = library ?? { saved_movie_ids: [], playlists: [] };
  const known = current.playlists.some((item) => item.id === playlist.id);
  return {
    ...current,
    playlists: known
      ? current.playlists.map((item) => (item.id === playlist.id ? playlist : item))
      : [playlist, ...current.playlists],
  };
};

export function useLibraryActions() {
  const client = useQueryClient();
  const store = (playlist: Playlist) =>
    client.setQueryData<Library>(keys.library, (library) => withPlaylist(library, playlist));

  const setSaved = useMutation({
    mutationFn: ({ filmId, saved }: { filmId: string; saved: boolean }) =>
      api<{ saved: boolean }>(`movies/library/saved/${filmId}`, { method: saved ? "PUT" : "DELETE" }),
    onSuccess: ({ saved }, { filmId }) =>
      client.setQueryData<Library>(keys.library, (library) => {
        const current = library ?? { saved_movie_ids: [], playlists: [] };
        const others = current.saved_movie_ids.filter((id) => id !== filmId);
        return { ...current, saved_movie_ids: saved ? [filmId, ...others] : others };
      }),
  });
  const createPlaylist = useMutation({
    mutationFn: (body: { name: string; movie_ids: string[] }) =>
      api<Playlist>("movies/library/playlists", { method: "POST", body }),
    onSuccess: store,
  });
  const setInPlaylist = useMutation({
    mutationFn: ({ playlistId, filmId, added }: { playlistId: string; filmId: string; added: boolean }) =>
      api<Playlist>(`movies/library/playlists/${playlistId}/movies/${filmId}`, { method: added ? "PUT" : "DELETE" }),
    onSuccess: store,
  });
  const renamePlaylist = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      api<Playlist>(`movies/library/playlists/${id}`, { method: "PATCH", body: { name } }),
    onSuccess: store,
  });
  const deletePlaylist = useMutation({
    mutationFn: (id: string) => api(`movies/library/playlists/${id}`, { method: "DELETE" }),
    onSuccess: (_data, id) =>
      client.setQueryData<Library>(
        keys.library,
        (library) => library && { ...library, playlists: library.playlists.filter((item) => item.id !== id) },
      ),
  });
  return { setSaved, createPlaylist, setInPlaylist, renamePlaylist, deletePlaylist };
}
