"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./api";
import { usePages } from "./community";

export const HELP_TOPICS = {
  payment: "A payment",
  film: "A film",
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

/** A JPG, PNG or WebP picture up to 5 MB, such as a bank alert. */
type Message = { message: string; attachment?: File | null };

const HELP = "help";
const ROOT = "support/my-cases";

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
        api<HelpCaseDetail>(ROOT, { method: "POST", body: messageBody(input) }),
      onSuccess,
    }),
    reply: useMutation({
      mutationFn: ({ id, ...input }: Message & { id: number }) =>
        api<HelpCaseDetail>(`${ROOT}/${id}/reply`, { method: "POST", body: messageBody(input) }),
      onSuccess,
    }),
  };
}
