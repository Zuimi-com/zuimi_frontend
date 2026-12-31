import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { hasAdminPermission } from "@/features/dashboard/permissions";
import { useAdminTutorial } from "../tutorials/AdminTutorialProvider";
import { axiosInstance } from "@/lib/axios";
import type { Application } from "@/features/coordination/data";
import type { Movie, MovieAsset } from "@/features/dashboard/service/movies";

type Reports = {
  count: number;
  next: string | null;
  results: Array<{
    id: string;
    reason: string;
    created_at: string;
    target: { title: string; type: string };
    author: { name: string } | null;
  }>;
};
export type Review = {
  kind: "Film" | "Report" | "Application";
  title: string;
  status: string;
  date: string;
  href: string;
  poster?: string | null;
  description: string;
};
export function filmStatus(a: MovieAsset) {
  if (a.status === "failed") return "Processing failed";
  if (a.can_publish) return a.is_streamable ? "New version" : "Ready to publish";
  if (a.status === "uploaded") return "Awaiting processing";
  if (a.status === "processing") return "Processing";
  return a.is_streamable ? "Published" : "Ready";
}

export function useReviews(enabled = true) {
  const { admin } = useAdminAuth();
  const { isPlayback } = useAdminTutorial();
  const allow = (key: string) => enabled && !isPlayback && hasAdminPermission(admin, key);
  const config = (section: string, path: string) => ({
    queryKey: ["workspace", admin?.id, path],
    enabled: allow(section),
    retry: 1,
    refetchOnMount: "always" as const,
  });
  const films = useQuery({
    ...config("catalog", "films"),
    queryFn: async () => (await axiosInstance.get<Movie[]>("/movies/")).data,
  });
  const assets = useQuery({
    ...config("catalog", "assets"),
    queryFn: async () => (await axiosInstance.get<MovieAsset[]>("/movies/admin/media/assets/")).data,
  });
  const creators = useQuery({
    ...config("creators", "applications"),
    queryFn: async () => (await axiosInstance.get<Application[]>("/coordination/applications/")).data,
  });
  const reports = useInfiniteQuery({
    ...config("reports", "reports"),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) =>
      (await axiosInstance.get<Reports>(`/community/report-review?status=pending&target=all&page=${pageParam}`)).data,
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
  });
  // A disabled query can still hold a previous response after a role change.
  const movies = allow("catalog") ? films.data : undefined;
  const applications = allow("creators") ? creators.data : undefined;
  const videos = allow("catalog") ? assets.data : undefined;
  const pages = allow("reports") ? reports.data?.pages : undefined;
  const posters = new Map(movies?.map((m) => [m.id, m.poster_image]));
  const rows: Review[] = [];
  for (const a of videos ?? []) {
    if (a.status !== "failed" && a.status !== "uploaded" && !a.can_publish) continue;
    rows.push({
      kind: "Film",
      title: a.movie_title,
      description: a.source_filename,
      date: a.updated_at,
      status: filmStatus(a),
      poster: posters.get(a.movie),
      href: `/admin/movies#asset-${encodeURIComponent(a.id)}`,
    });
  }
  for (const a of applications ?? []) {
    if (a.status !== "new" && a.status !== "reviewing") continue;
    rows.push({
      kind: "Application",
      title: a.film_title || a.name,
      description: a.name,
      date: a.created_at,
      status: a.status === "new" ? "New" : "In review",
      href: `/admin/creator-applications#application-${encodeURIComponent(a.id)}`,
    });
  }
  pages?.forEach((page, i) =>
    page.results.forEach((r) =>
      rows.push({
        kind: "Report",
        title: r.target.title || r.reason,
        description: r.reason,
        date: r.created_at,
        status: "Pending",
        href: `/admin/reports?page=${i + 1}#report-${encodeURIComponent(r.id)}`,
      }),
    ),
  );
  rows.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const sources = [
    { label: "Films", section: "catalog", query: films },
    { label: "Uploads", section: "catalog", query: assets },
    { label: "Applications", section: "creators", query: creators },
    { label: "Reports", section: "reports", query: reports },
  ].filter((s) => allow(s.section));
  const failures = sources.filter((s) => s.query.isError);
  const loading = sources.some((s) => s.query.isPending);
  const total = rows.filter((r) => r.kind !== "Report").length + (pages?.[0]?.count ?? 0);
  return {
    rows,
    applications,
    videos,
    movies,
    posters,
    reportCount: pages?.[0]?.count,
    total,
    loading,
    failures,
    more: allow("reports") && reports.hasNextPage,
    loadMore: () => reports.fetchNextPage(),
    busy: reports.isFetchingNextPage,
    refresh: () => sources.forEach((s) => void s.query.refetch()),
  };
}
export type Reviews = ReturnType<typeof useReviews>;
