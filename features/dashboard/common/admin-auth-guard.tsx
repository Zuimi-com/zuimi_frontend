"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "../context/admin-auth-context";

const AdminRouteGuard = ({ children }: { children: React.ReactNode }) => {
  const { loading, isAuthenticated } = useAdminAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace("/admin-login");
    }
  }, [loading, isAuthenticated, router]);

  // While checking auth → show loader
  if (loading) {
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center gap-3 bg-[#f6f7fb] text-slate-700">
        <span aria-hidden className="size-6 rounded-full border-2 border-indigo-200 border-t-indigo-600 motion-safe:animate-spin" />
        Checking your session…
      </div>
    );
  }

  // If not authenticated → render nothing while redirecting
  if (!isAuthenticated) return null;

  // Only authenticated users reach here
  return <>{children}</>;
};

export default AdminRouteGuard;
