"use client";

import { usePathname } from "next/navigation";
import { type PropsWithChildren, useRef, useState } from "react";
import Link from "next/link";
import { navigation } from "./navigation";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import "./workspace.css";
import Header from "./Header";
import Sidebar from "./Sidebar";
import { useAdminTutorial } from "./tutorials/AdminTutorialProvider";

const sidebarTutorialTargets = [
  '[data-tutorial="admin-sidebar"]',
  '[data-tutorial="admin-nav-tutorials"]',
  '[data-tutorial="admin-logout"]',
];

export default function AdminShell({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const { activeTutorial, stepIndex } = useAdminTutorial();
  const { admin } = useAdminAuth();
  const [compact, setCompact] = useState(false);
  const collapsed = compact && !activeTutorial;
  const tabs = navigation(admin)
    .flatMap((g) => g.items)
    .find((i) => i.tabs?.some((t) => t.path === pathname))?.tabs;
  const step = activeTutorial?.steps[stepIndex];
  const navTutorial = [step?.target, ...(step?.targets ?? [])].some(
    (target) => target !== undefined && sidebarTutorialTargets.includes(target),
  );
  const menuOpen = activeTutorial ? navTutorial : menuPath === pathname;

  return (
    <div
      className="aw flex h-dvh overflow-hidden"
      onKeyDown={(event) => {
        if (event.key === "Escape" && menuOpen && !activeTutorial && menuButton.current?.offsetParent) {
          event.preventDefault();
          setMenuPath(null);
          menuButton.current.focus();
        }
      }}
    >
      <Sidebar
        className={menuOpen ? "aw-side flex" : collapsed ? "hidden" : "aw-side hidden lg:flex"}
        onNavigate={() => {
          setMenuPath(null);
          if (menuButton.current?.offsetParent) {
            requestAnimationFrame(() => main.current?.focus());
          }
        }}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          menuButton={menuButton}
          menuOpen={menuOpen}
          onToggleMenu={() => setMenuPath(menuOpen ? null : pathname)}
          disableMenu={!!activeTutorial}
          collapsed={collapsed}
          onCollapse={() => setCompact(!compact)}
        />
        {menuOpen && (
          <button
            aria-label="Dismiss menu"
            onClick={() => setMenuPath(null)}
            className="fixed inset-0 top-16 z-20 bg-slate-950/30 lg:hidden"
          />
        )}
        <main
          id="admin-content"
          ref={main}
          tabIndex={-1}
          className={`${menuOpen ? "hidden lg:block" : "block"} min-w-0 flex-1 overflow-y-auto overscroll-contain focus:outline-none`}
        >
          <div className="aw-page" key={pathname}>
            {tabs && tabs.length > 1 && (
              <nav className="aw-tabs" aria-label="Section pages">
                {tabs.map((tab) => (
                  <Link
                    key={tab.path}
                    aria-current={tab.path === pathname ? "page" : undefined}
                    href={tab.path}
                    onClick={(event) => {
                      if (activeTutorial) event.preventDefault();
                    }}
                  >
                    {tab.label}
                  </Link>
                ))}
              </nav>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
