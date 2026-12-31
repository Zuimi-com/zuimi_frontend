"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { navigation } from "@/components/admin/navigation";
import { useAdminAuth } from "../context/admin-auth-context";
import { hasAdminPermission } from "../permissions";
import DashboardStats from "./dashboard-stats";

export default function AdminHome() {
  const { admin } = useAdminAuth();
  if (hasAdminPermission(admin, "overview")) return <DashboardStats />;

  return (
    <>
      <h1>Your workspace</h1>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        {navigation(admin).map(({ title, items }) => {
          const links = items
            .filter((item) => item.path !== "/admin")
            .flatMap((item) => (item.tabs ?? [item]).map((link) => ({ ...link, icon: item.icon })));
          if (!links.length) return null;
          return (
            <section key={title} className="aw-card">
              <div className="aw-bar">
                <h2>{title}</h2>
              </div>
              {links.map(({ path, label, icon: Icon }) => (
                <Link className="aw-row" href={path} key={path}>
                  <span className="aw-avatar"><Icon size={18} /></span>
                  <span className="flex-1 font-medium">{label}</span>
                  <ChevronRight size={16} />
                </Link>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
