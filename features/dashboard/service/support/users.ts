import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { CaseStatus, CaseTopic, SupportCaseDetail } from "./cases";
import { fetchSupport, Page, postSupport, SUPPORT, SupportPerson, useSupportMutation } from "./shared";

/** shadow_ban: their posts are visible only to them, and they are never told. */
export type LimitKind = "restrict" | "shadow_ban" | "suspend";

export type SupportUser = SupportPerson & {
  blocked_at: string | null;
  deleted_at: string | null;
  wipe_after: string | null;
  joined_at: string;
  balance: string;
  open_reports: number;
  limits: { kind: LimitKind; until: string | null }[];
  awaiting_activation: boolean;
};

export type SupportUserDetail = SupportUser & {
  phone_number: string | null;
  wallet_id: string;
  signup_method: "email" | "phone" | "google";
  two_factor_enabled: boolean;
  /** Tokens you may still give this person today; null means no limit. */
  tokens_left_to_give: string | null;
  /** Amounts are signed: a minus left the wallet. */
  transactions: { id: string; amount: string; description: string; created_at: string }[];
  /** Payment amounts are in kobo. */
  payments: {
    reference: string;
    amount: number;
    status: "PENDING" | "SUCCESS" | "FAILED";
    fulfilled_at: string | null;
    fulfilled_tokens: string | null;
    created_at: string;
  }[];
  films: { id: string; title: string; price: string; owned_since: string }[];
  reports: {
    id: string;
    kind: "post" | "comment" | "person";
    reason: string;
    resolved: boolean;
    decision: string;
    created_at: string;
  }[];
  cases: { id: number; subject: string; topic: CaseTopic; status: CaseStatus; last_message_at: string }[];
  history: {
    id: string;
    action: string;
    reason: string;
    actor: string;
    before: Record<string, unknown>;
    after: Record<string, unknown>;
    created_at: string;
  }[];
};

export type UserFilters = {
  /** unverified: signed up but never confirmed their email. */
  filter?: "all" | "online" | "reported" | "limited" | "unverified" | "blocked" | "deleted";
  /** Name, username, email, phone, wallet ID or payment reference. */
  q?: string;
  page?: number;
};

export const useSupportUsers = (filters: UserFilters = {}, enabled = true) =>
  useQuery({
    queryKey: [SUPPORT, "users", filters],
    enabled,
    queryFn: () => fetchSupport<Page<SupportUser> & { online_count: number }>("users/", filters),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

export const useSupportUser = (id: string | null) =>
  useQuery({
    queryKey: [SUPPORT, "users", "detail", id],
    enabled: Boolean(id),
    queryFn: () => fetchSupport<SupportUserDetail>(`users/${id}/`),
  });

/** Every change needs a reason of at least 10 characters, which is kept in the person's history. */
type Change = { id: string; reason: string };

function useUserChange<Extra extends object = object>(action: string) {
  return useSupportMutation(({ id, ...body }: Change & Extra) =>
    postSupport<SupportUserDetail>(`users/${id}/${action}/`, body),
  );
}

/** Leave days empty to limit someone until you lift it. */
export const useLimitUser = () => useUserChange<{ kind: LimitKind; days?: number | null }>("limit");
export const useLiftLimit = () => useUserChange<{ kind: LimitKind }>("lift");
/** A minus removes tokens. */
export const useCorrectBalance = () => useUserChange<{ amount: string }>("wallet");
/** Films that can be given, by title. The catalog list needs an access level the Support role does not have. */
export const useSupportFilms = (enabled: boolean) =>
  useQuery({
    queryKey: [SUPPORT, "films"],
    enabled,
    queryFn: () => fetchSupport<{ id: string; title: string }[]>("films/"),
  });
export const useGiveFilm = () => useUserChange<{ film: string }>("film");
export const useVerifyEmail = () => useUserChange("verify-email");
export const useTurnOffTwoStep = () => useUserChange("two-step");
export const useSendPasswordReset = () => useUserChange("password-reset");

/** Write to someone first. This opens a case they can reply to. */
export const useMessageUser = () =>
  useSupportMutation(({ id, ...body }: { id: string; subject: string; message: string }) =>
    postSupport<SupportCaseDetail>(`users/${id}/message/`, body),
  );

/** Restorable until the scheduled wipe. confirm is the person's username or email, typed out. Needs manage access to "accounts". */
export const useDeleteUser = () =>
  useSupportMutation(({ id, ...body }: Change & { confirm: string; block_email: boolean }) =>
    postSupport<{ id: string; deleted: true; email_blocked: boolean; wipe_after: string }>(`users/${id}/erase/`, body),
  );

export const useRestoreUser = () => useUserChange("restore");
