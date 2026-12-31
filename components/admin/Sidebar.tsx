"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { initials, navigation } from "./navigation";
import { useAdminTutorial } from "./tutorials/AdminTutorialProvider";

export default function Sidebar({ className, onNavigate }: { className: string; onNavigate: () => void }) {
  const path = usePathname();
  const { admin, logout } = useAdminAuth();
  const { isPlayback } = useAdminTutorial();
  return (
    <aside id="admin-sidebar" data-tutorial="admin-sidebar" className={className}>
      <div className="aw-brand">
        <Image src="/zuimi-logo.svg" alt="Zuimi" width={105} height={22} />
        <span>Admin</span>
      </div>
      <nav aria-label="Admin navigation">
        {navigation(admin).map((group) => (
          <div key={group.title}>
            <h2>{group.title}</h2>
            {group.items.map((item) => (
              <Link
                key={item.path}
                href={item.path}
                prefetch={false}
                data-tutorial={item.path === "/admin/tutorials" ? "admin-nav-tutorials" : undefined}
                aria-current={
                  item.path === path || item.tabs?.some((tab) => tab.path === path) ? "page" : undefined
                }
                onClick={(event) => {
                  if (isPlayback) event.preventDefault();
                  else if (!event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) onNavigate();
                }}
              >
                <item.icon size={18} aria-hidden />
                {item.label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="aw-account">
        <span className="aw-avatar">{initials(admin?.email ?? "")}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate" title={admin?.email}>
            {admin?.email.split("@")[0]}
          </p>
          <small>{admin?.is_superuser ? "Super admin" : "Admin"}</small>
        </div>
        <button
          type="button"
          aria-label="Log Out"
          title="Log Out"
          className="aw-icon"
          data-tutorial="admin-logout"
          disabled={isPlayback}
          onClick={async () => {
            await logout();
            window.location.href = "/admin-login";
          }}
        >
          <LogOut size={18} />
        </button>
      </div>
    </aside>
  );
}
