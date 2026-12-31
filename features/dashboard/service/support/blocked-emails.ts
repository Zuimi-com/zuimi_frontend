import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { axiosInstance } from "@/lib/axios";

import { fetchSupport, Page, postSupport, SUPPORT, useSupportMutation } from "./shared";

export type BlockedEmail = { id: number; email: string; reason: string; blocked_by: string; created_at: string };

/** Needs manage access to "accounts", even to read. */
export const useBlockedEmails = (filters: { q?: string; page?: number } = {}, enabled = true) =>
  useQuery({
    queryKey: [SUPPORT, "blocked-emails", filters],
    enabled,
    queryFn: () => fetchSupport<Page<BlockedEmail>>("blocked-emails/", filters),
    placeholderData: keepPreviousData,
  });

/** Stops new accounts with this email. An account that already uses it keeps working. */
export const useBlockEmail = () =>
  useSupportMutation((body: { email: string; reason: string }) => postSupport<BlockedEmail>("blocked-emails/", body));

export const useUnblockEmail = () =>
  useSupportMutation(async (id: number) => {
    await axiosInstance.delete(`/support/blocked-emails/${id}/`);
  });
