"use client";

import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { ChevronRight, Menu, PanelLeft, X } from "lucide-react";
import { type Ref } from "react";
import { usePathname } from "next/navigation";
import { initials, navigation } from "./navigation";
import Commands from "./workspace/Commands";
import AdminPageHelp from "./tutorials/AdminPageHelp";

type HeaderProps = {
  menuButton: Ref<HTMLButtonElement>;
  menuOpen: boolean;
  onToggleMenu: () => void;
  disableMenu: boolean;
  collapsed: boolean;
  onCollapse: () => void;
};

export default function Header({
  menuButton,
  menuOpen,
  onToggleMenu,
  disableMenu,
  collapsed,
  onCollapse,
}: HeaderProps) {
  const { admin } = useAdminAuth();
  const path = usePathname();
  const group = navigation(admin).find((g) =>
    g.items.some((i) => i.path === path || i.tabs?.some((t) => t.path === path)),
  );
  const title = group?.items.flatMap((i) => i.tabs ?? [i]).find((t) => t.path === path)?.label;
  return (
    <header className="aw-header">
      <button
        ref={menuButton}
        type="button"
        aria-label={menuOpen ? "Close admin navigation" : "Open admin navigation"}
        aria-expanded={menuOpen}
        aria-controls="admin-sidebar"
        disabled={disableMenu}
        onClick={onToggleMenu}
        className="aw-icon lg:hidden"
      >
        {menuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
      <button
        type="button"
        aria-label="Toggle sidebar"
        aria-expanded={!collapsed}
        aria-controls="admin-sidebar"
        disabled={disableMenu}
        onClick={onCollapse}
        className="aw-icon hidden lg:flex"
      >
        <PanelLeft size={19} />
      </button>
      <div className="flex min-w-0 items-center gap-3 text-sm">
        <span className="hidden items-center gap-3 border-l pl-5 text-slate-500 xl:flex">
          {group?.title}
          <ChevronRight size={15} />
        </span>
        <span className="truncate font-medium">{title ?? "Admin"}</span>
      </div>
      <div className="flex-1" />
      {!menuOpen && <Commands key={path} />}
      <AdminPageHelp key={"help-" + path} />
      <span
        className="aw-avatar"
        data-tutorial="admin-header-identity"
        title={admin?.email}
        aria-label={admin?.email}
      >
        {initials(admin?.email ?? "")}
      </span>
    </header>
  );
}
