"use client";

import { Bell, ChevronLeft, Home, Search, User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ReactNode, Suspense, useEffect, useRef, useState } from "react";

import { tokens } from "@/lib/viewer/format";
import { useCommunityUnread, useNotifications, useProfile, useWallet } from "@/lib/viewer/queries";

import { Avatar } from "./ui";

const NAV = [
  { href: "/test", label: "Home" },
  { href: "/test/discover", label: "Discover" },
  { href: "/test/community", label: "Community" },
  { href: "/test/me", label: "My library" },
];
const TABS = [
  { href: "/test", label: "Home", Icon: Home },
  { href: "/test/discover", label: "Discover", Icon: Search },
  { href: "/test/notifications", label: "Notifications", Icon: Bell },
  { href: "/test/me", label: "Me", Icon: User },
];

const isCurrent = (pathname: string, href: string) =>
  href === "/test" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

/** Phone titles of pages opened from a tab; a film shows its own artwork instead. */
function subPageTitle(pathname: string) {
  const path = pathname.replace(/^\/test\/?/, "");
  if (TABS.some((tab) => tab.href === pathname)) return null;
  const titles: [RegExp, string][] = [
    [/^films\//, "Film"],
    [/^me\/playlists\//, "Playlist"],
    [/^wallet\/buy/, "Buy tokens"],
    [/^wallet\/share/, "Share tokens"],
    [/^wallet/, "Wallet"],
    [/^community\/posts/, "Post"],
    [/^community\/write/, "Write a post"],
    [/^community\/people/, "Profile"],
    [/^community\/guidelines/, "Community guidelines"],
    [/^community/, "Community"],
    [/^settings/, "Settings"],
  ];
  return titles.find(([pattern]) => pattern.test(path))?.[1] ?? "Zuimi";
}

function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const current = useSearchParams().get("q") ?? "";
  const [value, setValue] = useState(current);
  const input = useRef<HTMLInputElement>(null);
  // While someone types, the address follows the box and never the other way round.
  useEffect(() => {
    if (document.activeElement !== input.current) setValue(current);
  }, [current]);
  return (
    <label className="search">
      <Search size={18} aria-hidden="true" />
      <span className="sr-only">Search films, genres, cast</span>
      <input
        ref={input}
        type="search"
        value={value}
        placeholder="Films, genres, cast"
        onChange={(event) => {
          setValue(event.target.value);
          const target = `/test/discover?q=${encodeURIComponent(event.target.value)}`;
          if (pathname === "/test/discover") router.replace(target, { scroll: false });
          else router.push(target);
        }}
      />
    </label>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const profile = useProfile().data;
  const wallet = useWallet().data;
  const unread = (useNotifications().data?.unread_count ?? 0) + (useCommunityUnread().data?.count ?? 0);
  const title = subPageTitle(pathname);
  const name = profile?.full_name || profile?.user_name || "Zuimi viewer";
  const logo = (
    <Link href="/test" aria-label="Zuimi home" className="flex min-h-11 items-center">
      <Image src="/zuimi-logo.svg" alt="Zuimi" width={104} height={22} priority />
    </Link>
  );
  const balance = wallet && (
    <Link href="/test/wallet" className="btn sm num" aria-label={`Wallet, ${tokens(wallet.balance)}`}>
      {tokens(wallet.balance)}
    </Link>
  );

  return (
    <>
      <header className="topbar only-wide">
        {logo}
        <nav aria-label="Main">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} aria-current={isCurrent(pathname, item.href) ? "page" : undefined}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex min-w-0 flex-1 justify-end">
          <div className="w-full max-w-[300px]">
            <Suspense>
              <SearchBox />
            </Suspense>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {balance}
          <Link
            href="/test/notifications"
            className="icon relative"
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          >
            <Bell size={21} />
            {unread > 0 && <span className="dot right-2.5 top-2.5" />}
          </Link>
          <Link href="/test/me" aria-label="My library and profile">
            <Avatar name={name} src={profile?.profile_picture} size={40} />
          </Link>
        </div>
      </header>

      {title === null ? (
        <header className="topbar only-phone">
          {logo}
          {balance}
        </header>
      ) : (
        <header className="subbar only-phone">
          <button
            type="button"
            className="icon"
            aria-label="Back"
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/test"))}
          >
            <ChevronLeft size={22} />
          </button>
          <span className="truncate">{title}</span>
        </header>
      )}

      <main className="flex-1">{children}</main>

      <nav aria-label="Main" className="tabs only-phone">
        {TABS.map(({ href, label, Icon }) => (
          <Link key={href} href={href} aria-current={isCurrent(pathname, href) ? "page" : undefined}>
            <span className="relative">
              <Icon size={22} aria-hidden="true" />
              {label === "Notifications" && unread > 0 && <span className="dot -right-1 -top-0.5" />}
            </span>
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
