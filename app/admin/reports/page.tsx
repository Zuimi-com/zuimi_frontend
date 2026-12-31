"use client";

import { useSearchParams } from "next/navigation";
import ReportQueue from "@/components/operator/ReportQueue";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { hasAdminPermission } from "@/features/dashboard/permissions";

export default function AdminReportsPage() {
  const { admin } = useAdminAuth();
  const page = Number(useSearchParams().get("page"));
  const initialPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  return <ReportQueue key={initialPage} initialPage={initialPage} basePath="/api/admin/backend" canDecide={hasAdminPermission(admin, "reports", "manage")} />;
}
