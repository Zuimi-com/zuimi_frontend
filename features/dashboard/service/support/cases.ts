import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { fetchSupport, Page, postSupport, SUPPORT, SupportPerson, useSupportMutation } from "./shared";

export type CaseTopic = "payment" | "film" | "account" | "community";
/** open: waiting for support. waiting: waiting for the person. */
export type CaseStatus = "open" | "waiting" | "closed";

export type SupportCase = {
  id: number;
  topic: CaseTopic;
  subject: string;
  status: CaseStatus;
  /** Reference of the payment the case is about. */
  payment: string | null;
  film: string | null;
  film_title: string | null;
  person: SupportPerson;
  assigned_to: SupportPerson | null;
  created_at: string;
  last_message_at: string;
  closed_at: string | null;
};

export type SupportMessage = {
  id: number;
  from_support: boolean;
  author_name: string;
  body: string;
  attachment_name: string;
  /** Stops working after 15 minutes; reload the case for a new one. */
  attachment_url: string | null;
  created_at: string;
};

export type SupportCaseDetail = SupportCase & { messages: SupportMessage[] };

export type CaseFilters = {
  /** current: everything that is not closed. */
  status?: CaseStatus | "current" | "all";
  topic?: CaseTopic | "all";
  mine?: boolean;
  q?: string;
  page?: number;
};

export const useSupportCases = (filters: CaseFilters = {}, enabled = true) =>
  useQuery({
    queryKey: [SUPPORT, "cases", filters],
    enabled,
    queryFn: () => fetchSupport<Page<SupportCase> & { open_count: number }>("cases/", filters),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

export const useSupportCase = (id: number | null) =>
  useQuery({
    queryKey: [SUPPORT, "cases", "detail", id],
    enabled: id !== null,
    queryFn: () => fetchSupport<SupportCaseDetail>(`cases/${id}/`),
    refetchInterval: 30_000,
  });

export const useReplyToCase = () =>
  useSupportMutation(({ id, message }: { id: number; message: string }) =>
    postSupport<SupportCaseDetail>(`cases/${id}/reply/`, { message }),
  );

export const useCloseCase = () =>
  useSupportMutation((id: number) => postSupport<SupportCaseDetail>(`cases/${id}/close/`));

export const useReopenCase = () =>
  useSupportMutation((id: number) => postSupport<SupportCaseDetail>(`cases/${id}/reopen/`));

/** Take a case, or put it back for anyone. */
export const useAssignCase = () =>
  useSupportMutation(({ id, mine }: { id: number; mine: boolean }) =>
    postSupport<SupportCaseDetail>(`cases/${id}/assign/`, { mine }),
  );
