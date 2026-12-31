"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, ViewerApiError } from "./api";
import { usePages } from "./community";

export const HELP_TOPICS = {
  payment: "A payment didn’t arrive",
  film: "A film I bought",
  account: "Signing in or my account",
  community: "A person or a community",
} as const;
export type HelpTopic = keyof typeof HELP_TOPICS;

export type HelpCase = {
  /** The case number to quote. */
  id: number;
  topic: HelpTopic;
  subject: string;
  /** open: support will answer. waiting: support answered and is waiting for you. */
  status: "open" | "waiting" | "closed";
  payment: string | null;
  film: string | null;
  created_at: string;
  last_message_at: string;
};

export type HelpMessage = {
  id: number;
  from_support: boolean;
  body: string;
  attachment_name: string;
  /** Stops working after 15 minutes; reload the case for a new one. */
  attachment_url: string | null;
  created_at: string;
};

export type HelpCaseDetail = HelpCase & { messages: HelpMessage[] };

export const HELP_STATUS: Record<HelpCase["status"], string> = {
  open: "Waiting for support",
  waiting: "Support replied",
  closed: "Closed",
};

/** One of the viewer's own payments. The amount is in kobo. */
export type HelpPayment = { reference: string; amount: number; credited: boolean; created_at: string };

/** A JPG, PNG or WebP picture up to 5 MB, such as a bank alert. */
type Message = { message: string; attachment?: File | null };

const HELP = "help";
const ROOT = "support/my-cases";

/** Why a message was not sent. Storing the picture can fail while messages still work. */
const send = async (path: string, input: Message & Record<string, string | File | null | undefined>) => {
  try {
    return await api<HelpCaseDetail>(path, { method: "POST", body: messageBody(input) });
  } catch (error) {
    if (input.attachment && error instanceof ViewerApiError && error.status === 503) {
      throw new ViewerApiError("The picture could not be saved. Try again, or send your message without it.", 503);
    }
    throw error;
  }
};

/** Sends plain JSON unless there is a picture to carry. */
function messageBody({ attachment, ...fields }: Message & Record<string, string | File | null | undefined>) {
  const filled = Object.entries(fields).filter((entry): entry is [string, string] => Boolean(entry[1]));
  if (!attachment) return Object.fromEntries(filled);
  const form = new FormData();
  for (const [name, value] of filled) form.append(name, value);
  form.append("attachment", attachment);
  return form;
}

export const useHelpCases = (enabled = true) => usePages<HelpCase>([HELP], ROOT, enabled);

export const useHelpPayments = (enabled: boolean) =>
  useQuery({
    queryKey: ["community", HELP, "payments"],
    enabled,
    queryFn: () => api<HelpPayment[]>(`${ROOT}/payments`),
  });

export const useHelpCase = (id: number | null) =>
  useQuery({
    queryKey: ["community", HELP, id],
    enabled: id !== null,
    queryFn: () => api<HelpCaseDetail>(`${ROOT}/${id}`),
    refetchInterval: 30_000,
  });

export function useHelpActions() {
  const client = useQueryClient();
  const onSuccess = () => client.invalidateQueries({ queryKey: ["community", HELP] });
  return {
    /** payment is the reference of one of the viewer's own payments. */
    open: useMutation({
      mutationFn: (input: Message & { topic: HelpTopic; payment?: string; film?: string }) =>
        send(ROOT, input),
      onSuccess,
    }),
    reply: useMutation({
      mutationFn: ({ id, ...input }: Message & { id: number }) =>
        send(`${ROOT}/${id}/reply`, input),
      onSuccess,
    }),
  };
}
