import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { CaseStatus } from "./cases";
import { fetchSupport, Page, postSupport, SUPPORT, SupportPerson, useSupportMutation } from "./shared";

/**
 * goodwill: Zuimi took the loss. recovered: it did, and the money arrived later.
 * paid_not_credited: Paystack has the money but something did not match.
 */
export type PaymentState =
  | "credited"
  | "goodwill"
  | "recovered"
  | "paid_not_credited"
  | "declined"
  | "not_confirmed";

export type PaymentOutcome = "credit" | "goodwill" | "ask" | "decline";

/** Money is in kobo; tokens are decimal strings. */
export type SupportPayment = {
  reference: string;
  amount: number;
  status: "PENDING" | "SUCCESS" | "FAILED";
  state: PaymentState;
  /** Someone has an open case about it. */
  asked_about: boolean;
  person: SupportPerson | null;
  fulfilled_tokens: string | null;
  fulfilled_at: string | null;
  paid_at: string | null;
  created_at: string;
};

export type SupportPaymentDetail = SupportPayment & {
  email: string;
  tokens_due: string;
  /** Paystack's answer when it was last asked; null if it never was. */
  paystack: {
    status: string | null;
    amount: number | null;
    currency: string | null;
    email: string | null;
    paid_at: string | null;
    channel: string | null;
    gateway_response: string | null;
    /** What does not match our record, for example "Email mismatch". */
    problem: string | null;
  } | null;
  options: PaymentOutcome[];
  goodwill_needs_superuser: boolean;
  resolutions: {
    kind: "credit" | "goodwill" | "declined";
    reason: string;
    actor: string;
    tokens: string | null;
    cost: number;
    recovered_at: string | null;
    created_at: string;
  }[];
  cases: { id: number; subject: string; status: CaseStatus; last_message_at: string }[];
};

export type PaymentFilters = {
  /** The server shows "attention" by default, or everything while searching. */
  state?: PaymentState | "attention" | "all";
  /** Reference, Paystack ID, email, name or username. */
  q?: string;
  page?: number;
};

const paymentPath = (reference: string) => `payments/${encodeURIComponent(reference)}/`;

export const useSupportPayments = (filters: PaymentFilters = {}, enabled = true) =>
  useQuery({
    queryKey: [SUPPORT, "payments", filters],
    enabled,
    queryFn: () => fetchSupport<Page<SupportPayment>>("payments/", filters),
    placeholderData: keepPreviousData,
  });

export const useSupportPayment = (reference: string | null) =>
  useQuery({
    queryKey: [SUPPORT, "payments", "detail", reference],
    enabled: Boolean(reference),
    queryFn: () => fetchSupport<SupportPaymentDetail>(paymentPath(reference!)),
  });

/** Ask Paystack again. If everything matches, the tokens are credited straight away. */
export const useCheckPayment = () =>
  useSupportMutation((reference: string) =>
    postSupport<SupportPaymentDetail & { found_at_paystack: boolean }>(`${paymentPath(reference)}check/`),
  );

/** message is sent to the person in their case. */
type Resolution = { reference: string } & (
  | { outcome: "ask"; message: string }
  | { outcome: Exclude<PaymentOutcome, "ask">; reason: string; message?: string }
);

export const useResolvePayment = () =>
  useSupportMutation(({ reference, ...body }: Resolution) =>
    postSupport<SupportPaymentDetail>(`${paymentPath(reference)}resolve/`, body),
  );
