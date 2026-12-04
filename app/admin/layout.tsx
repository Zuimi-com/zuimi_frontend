import AdminPageGuard from "@/features/dashboard/common/admin-page-guard";
import AdminShell from "@/components/admin/AdminShell";
import AdminRouteGuard from "@/features/dashboard/common/admin-auth-guard";
import { AdminTutorialProvider } from "@/components/admin/tutorials/AdminTutorialProvider";
import { PropsWithChildren, Suspense } from "react";

const AdminDashboardLayout = ({ children }: PropsWithChildren) => {
  return (
    <AdminRouteGuard>
      <Suspense fallback={null}>
        <AdminTutorialProvider>
          <AdminShell>
            <AdminPageGuard>{children}</AdminPageGuard>
          </AdminShell>
        </AdminTutorialProvider>
      </Suspense>
    </AdminRouteGuard>
  );
};

export default AdminDashboardLayout;
