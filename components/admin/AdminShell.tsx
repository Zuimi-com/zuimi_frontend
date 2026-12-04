"use client";

import { usePathname } from "next/navigation";
import { type PropsWithChildren, useRef, useState } from "react";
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
  const step = activeTutorial?.steps[stepIndex];
  const navTutorial = [step?.target, ...(step?.targets ?? [])].some(
    (target) => target !== undefined && sidebarTutorialTargets.includes(target),
  );
  const menuOpen = activeTutorial ? navTutorial : menuPath === pathname;

  return (
    <div
      className="flex h-dvh flex-col overflow-hidden bg-gray-50 font-sans"
      onKeyDown={(event) => {
        if (event.key === "Escape" && menuOpen && !activeTutorial && menuButton.current?.offsetParent) {
          event.preventDefault();
          setMenuPath(null);
          menuButton.current.focus();
        }
      }}
    >
      <div className="shrink-0">
        <Header
          menuButton={menuButton}
          menuOpen={menuOpen}
          onToggleMenu={() => setMenuPath(menuOpen ? null : pathname)}
          disableMenu={!!activeTutorial}
        />
      </div>
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar
          className={menuOpen ? "block" : "hidden lg:block"}
          onNavigate={() => {
            setMenuPath(null);
            if (menuButton.current?.offsetParent) {
              requestAnimationFrame(() => main.current?.focus());
            }
          }}
        />
        <main
          id="admin-content"
          ref={main}
          tabIndex={-1}
          className={`${menuOpen ? "hidden lg:block" : "block"} min-w-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 focus:outline-none sm:p-6 xl:p-8`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
