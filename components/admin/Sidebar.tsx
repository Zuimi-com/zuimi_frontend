"use client";

import { canVisitAdminPage } from "@/features/dashboard/permissions";
import { AdminSection } from "@/types/admin";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { useAdminTutorial } from "@/components/admin/tutorials/AdminTutorialProvider";
import Link from "next/link";
import { CalendarDays, ClipboardList, Flag, ShieldCheck, UsersRound } from "lucide-react";
import { usePathname } from "next/navigation";

type NavItem = {
  key: AdminSection;
  label: string;
  icon: React.ReactNode;
};

function cx(...classes: Array<string | false | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export default function Sidebar({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { logout, admin } = useAdminAuth();
  const { isPlayback } = useAdminTutorial();
  const items: NavItem[] = [
    { key: "/admin/creator-applications", label: "Creator Applications", icon: <span aria-hidden="true" className="text-xl">◇</span> },
    { key: "/admin/admins", label: "Admin Access", icon: <UsersRound size={20} /> },
    { key: "/admin/audit", label: "Audit History", icon: <ClipboardList size={20} /> },
    { key: "/admin/reports", label: "Report Review", icon: <Flag size={20} /> },
    { key: "/admin/forensics", label: "Forensics", icon: <ShieldCheck size={20} /> },
    { key: "/eco/boarddash/55019", label: "Coordination Board", icon: <CalendarDays size={20} /> },
    ...(admin?.capabilities?.manage_operators
      ? [{ key: "/admin/operators" as AdminSection, label: "Operators", icon: <span aria-hidden="true" className="text-xl">◈</span> }]
      : []),
    {
      key: "/admin",
      label: "Dashboard",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <rect x="3" y="3" width="7" height="7" strokeWidth="2" />
          <rect x="14" y="3" width="7" height="7" strokeWidth="2" />
          <rect x="3" y="14" width="7" height="7" strokeWidth="2" />
          <rect x="14" y="14" width="7" height="7" strokeWidth="2" />
        </svg>
      ),
    },
    {
      key: "/admin/newsletter",
      label: "Newsletter History",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
      ),
    },
    {
      key: "/admin/movies",
      label: "Movies",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M4 7h16M7 4l2 3m4-3l2 3m4-3l2 3M5 7v12a2 2 0 002 2h10a2 2 0 002-2V7"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M10 11l5 3-5 3v-6z"
          />
        </svg>
      ),
    },
    {
      key: "/admin/producers",
      label: "Producers",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M9 6V4h6v2m-9 3h12a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2v-7a2 2 0 012-2zm-2 4h16"
          />
        </svg>
      ),
    },
    {
      key: "/admin/directors",
      label: "Directors",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M7 4h10a2 2 0 012 2v12a2 2 0 01-2 2H7a2 2 0 01-2-2V6a2 2 0 012-2z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M9 9h6M9 13h6M9 17h4"
          />
        </svg>
      ),
    },
    {
      key: "/admin/actors",
      label: "Actors",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M16 14a4 4 0 10-8 0"
          />
          <circle cx="12" cy="8" r="3" strokeWidth="2" />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M4 20c0-3.314 3.582-6 8-6s8 2.686 8 6"
          />
        </svg>
      ),
    },
    {
      key: "/admin/genres",
      label: "Genres",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M7 7h10v10H7z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M4 12h16M12 4v16"
          />
        </svg>
      ),
    },
    {
      key: "/admin/compose-letter",
      label: "Compose Letter",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
          />
        </svg>
      ),
    },
    {
      key: "/admin/subscribers",
      label: "Subscribers overview",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0 2 2 0 014 0z"
          />
        </svg>
      ),
    },
    {
      key: "/admin/images",
      label: "Newsletter Images",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          viewBox="0 0 24 24"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="M21 15l-5-5L5 21" />
        </svg>
      ),
    },
    {
      key: "/admin/tutorials",
      label: "Tutorials & Help",
      icon: (
        <svg
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M4 5.5A2.5 2.5 0 016.5 3H11v16H6.5A2.5 2.5 0 004 21.5v-16zm16 0A2.5 2.5 0 0017.5 3H13v16h4.5a2.5 2.5 0 012.5 2.5v-16z"
          />
        </svg>
      ),
    },
  ];

  return (
    <aside
      id="admin-sidebar"
      data-tutorial="admin-sidebar"
      className={cx("h-full w-full shrink-0 overflow-y-auto overscroll-contain p-3 sm:p-6 lg:w-64 lg:border-r lg:border-gray-200 xl:w-72", className)}
    >
      <div className="flex min-h-full flex-col rounded-xl border border-gray-100 bg-white p-4 shadow-md">
        <nav aria-label="Admin navigation" className="space-y-1">
          {items.filter(item => canVisitAdminPage(admin, item.key)).map((item) => {
            const active = item.key === pathname;

            return (
              <Link
                key={item.key}
                href={item.key}
                data-tutorial={
                  item.key === "/admin/tutorials"
                    ? "admin-nav-tutorials"
                    : undefined
                }
                aria-current={active ? "page" : undefined}
                onClick={(event) => {
                  if (isPlayback) event.preventDefault();
                  else if (!event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) onNavigate?.();
                }}
                className={cx(
                  "w-full text-left relative flex min-h-11 items-center gap-3 px-3 py-2.5 rounded-lg transition",
                  active
                    ? "zuimi-gradient text-white"
                    : "text-gray-700 hover:bg-gray-50",
                )}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-8 rounded-full zuimi-gradient" />
                )}
                {item.icon}
                <span className={cx("text-sm", active && "font-medium")}>
                  {item.label}
                </span>
              </Link>
            );
          })}

          {/* <div className="mt-8 px-3">
            <p className="text-xs text-gray-400">events</p>
          </div> */}
        </nav>

        <div className="mt-auto pt-6">
          <button
            type="button"
            data-tutorial="admin-logout"
            disabled={isPlayback}
            className="w-full text-left flex min-h-11 items-center gap-3 px-3 py-2.5 text-gray-700 hover:bg-gray-50 rounded-lg"
            onClick={async () => {
              await logout();
              window.location.href = "/admin-login";
            }}
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
            <span className="text-sm">Log Out</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
