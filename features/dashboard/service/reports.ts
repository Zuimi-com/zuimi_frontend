import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { axiosInstance } from "@/lib/axios";

import { Page, refused, SUPPORT } from "./support/shared";

export type ReportKind = "post" | "comment" | "person" | "film";
export type ReportDecision =
  | "dismiss"
  | "mark_spoiler"
  | "remove_content"
  | "restrict_user"
  | "shadow_ban_user"
  | "suspend_user"
  | "close_community";

const LIMITS: ReportDecision[] = ["restrict_user", "shadow_ban_user", "suspend_user"];
const CONTENT: ReportDecision[] = ["dismiss", "mark_spoiler", "remove_content", ...LIMITS];
/** The decisions the server accepts for each kind of report. */
export const DECISIONS_FOR: Record<ReportKind, ReportDecision[]> = {
  post: CONTENT,
  comment: CONTENT,
  person: ["dismiss", ...LIMITS],
  film: ["dismiss", "close_community"],
};
/** Only a limit on a person can end by itself. */
export const canHaveEndDate = (decision: ReportDecision) => LIMITS.includes(decision);

export type CommunityReport = {
  id: string;
  report_count: number;
  reason: string;
  details: string;
  created_at: string;
  resolved: boolean;
  reviewed_at: string | null;
  decision: ReportDecision | "";
  decision_reason: string;
  target: {
    id: string;
    type: ReportKind;
    film: string | null;
    title: string;
    body: string;
    /** For a film: its community is closed. */
    removed: boolean;
    deleted: boolean;
    spoiler: boolean;
  };
  /** Whoever a decision would act on; null for a film's community. */
  author: { id: string; name: string; restricted: boolean; suspended: boolean; shadow_banned: boolean } | null;
};

export type CommunityReportDetail = CommunityReport & {
  reports: { id: string; reporter: string; reason: string; details: string; created_at: string; resolved: boolean }[];
};

export type ReportFilters = {
  status?: "pending" | "resolved";
  /** content: posts and comments, which is the server's default. */
  target?: "content" | "person" | "film" | "all";
  page?: number;
};

const ROOT = "/community/report-review/";
const REPORTS = "community-reports";
// Trying a refusal again would hold a finished decision on screen for several seconds.
const retry = (failures: number, error: unknown) => failures < 3 && !refused(error);

export const useCommunityReports = (filters: ReportFilters = {}, enabled = true) =>
  useQuery({
    queryKey: [REPORTS, filters],
    enabled,
    retry,
    queryFn: async () => (await axiosInstance.get<Page<CommunityReport>>(ROOT, { params: filters })).data,
    placeholderData: keepPreviousData,
  });

export const useCommunityReport = (id: string | null) =>
  useQuery({
    queryKey: [REPORTS, "detail", id],
    enabled: Boolean(id),
    retry,
    queryFn: async () => (await axiosInstance.get<CommunityReportDetail>(`${ROOT}${id}/`)).data,
  });

function useReportChange<Input extends { id: string }>(action: "decide" | "reopen") {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: Input) =>
      (await axiosInstance.post<CommunityReport>(`${ROOT}${id}/${action}/`, body)).data,
    // A decision can limit the person, which their support profile shows.
    onSuccess: () =>
      Promise.all([REPORTS, SUPPORT, "workspace"].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
}

/** Settles every open report about the same item. Leave days empty for a limit without an end. */
export const useDecideReport = () =>
  useReportChange<{ id: string; decision: ReportDecision; reason: string; days?: number | null }>("decide");

/** Undo a decision and put its reports back in the queue. */
export const useReopenReport = () => useReportChange<{ id: string; reason: string }>("reopen");
