"use client";

import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { Menu, X } from "lucide-react";
import type { Ref } from "react";
import AdminPageHelp from "./tutorials/AdminPageHelp";

type HeaderProps = {
  menuButton?: Ref<HTMLButtonElement>;
  menuOpen?: boolean;
  onToggleMenu?: () => void;
  disableMenu?: boolean;
};

export default function Header({ menuButton, menuOpen, onToggleMenu, disableMenu }: HeaderProps) {
  const { admin, loading } = useAdminAuth();

  const getInitials = (name: string) =>
    name
      .split(" ")
      .map((word) => word[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

  const displayName = admin?.email ?? "";

  return (
    <header className="zuimi-gradient relative z-10 flex items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-4">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        {onToggleMenu && (
          <button
            type="button"
            ref={menuButton}
            aria-label={menuOpen ? "Close admin navigation" : "Open admin navigation"}
            aria-expanded={menuOpen}
            aria-controls="admin-sidebar"
            onClick={onToggleMenu}
            disabled={disableMenu}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-white/40 text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:hidden"
          >
            {menuOpen ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}
          </button>
        )}
        <div className="bg-[linear-gradient(to_right,#1683EE,#F12F7A,#F68812)] bg-clip-text text-2xl font-extrabold text-transparent sm:text-3xl">
          zuimi
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 text-white sm:gap-3">
        <AdminPageHelp />
        <div
          data-tutorial="admin-header-identity"
          className="flex items-center gap-2"
          title={displayName}
        >
          {loading ? (
            <>
              <div className="h-8 w-8 animate-pulse rounded-full bg-white/50" />
              <div className="hidden h-4 w-16 animate-pulse sm:block rounded bg-white/50" />
            </>
          ) : admin ? (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80">
              <span className="text-xs font-semibold text-blue-600">
                {getInitials(displayName)}
              </span>
            </div>
          ) : (
            <>
              <div className="h-8 w-8 rounded-full bg-white/80" />
              <span className="hidden text-sm sm:inline">Guest</span>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

