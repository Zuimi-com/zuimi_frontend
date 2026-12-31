"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { api, errorText } from "@/lib/viewer/api";
import type { Recipient } from "@/lib/viewer/types";

/** Looks up whose wallet an ID belongs to once typing pauses. */
export function useRecipient(walletId: string) {
  const id = walletId.trim();
  const [settled, setSettled] = useState(id);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(id), 400);
    return () => window.clearTimeout(timer);
  }, [id]);
  const ready = settled === id && id.length >= 4;
  const query = useQuery({
    queryKey: ["recipient", settled],
    enabled: ready,
    queryFn: () => api<Recipient>(`wallet/transfer/recipient-lookup?wallet_id=${encodeURIComponent(settled)}`),
  });
  return {
    recipient: ready ? query.data : undefined,
    checking: id.length >= 4 && (!ready || query.isFetching),
    error: ready && query.error ? errorText(query.error) : "",
  };
}
