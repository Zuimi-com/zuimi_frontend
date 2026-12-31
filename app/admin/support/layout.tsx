"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import "./desk.css";

// Profiles, private attachment URLs and available actions belong to one access context.
function Session({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false, gcTime: 60000, refetchOnWindowFocus: true } },
      }),
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
export default function SupportLayout({ children }: { children: ReactNode }) {
  const { admin } = useAdminAuth();
  return (
    <Session key={JSON.stringify([admin?.id, admin?.is_superuser, admin?.permissions])}>{children}</Session>
  );
}
