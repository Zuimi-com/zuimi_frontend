"use client";
import Link from "next/link";
import { Bell, Plus, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { canVisitAdminPage, hasAdminPermission } from "@/features/dashboard/permissions";
import { navigation } from "../navigation";
import { useAdminTutorial } from "../tutorials/AdminTutorialProvider";
import { ReviewList } from "./ReviewList";
import { useReviews } from "./useReviews";
import "./commands.css";

export default function Commands({ quick = false }: { quick?: boolean }) {
  const { admin } = useAdminAuth();
  const { isPlayback } = useAdminTutorial();
  const [mode, setMode] = useState<"search" | "add" | "reviews" | null>(null);
  const [text, setText] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const query = text.trim().toLowerCase();
  const data = useReviews(mode === "reviews" || (mode === "search" && !!query));
  const actions = [
    { path: "/admin/movies", label: "Add film", allowed: hasAdminPermission(admin, "catalog", "manage") },
    {
      path: "/admin/producers",
      label: "Add producer",
      allowed: hasAdminPermission(admin, "producers", "manage"),
    },
    {
      path: "/admin/compose-letter",
      label: "Compose letter",
      allowed: canVisitAdminPage(admin, "/admin/compose-letter"),
    },
    {
      path: "/admin/images",
      label: "Upload image",
      allowed: hasAdminPermission(admin, "newsletter", "manage"),
    },
    {
      path: "/admin/admins",
      label: "Manage invitations",
      allowed: canVisitAdminPage(admin, "/admin/admins"),
    },
  ].filter((a) => a.allowed);
  const destinations = navigation(admin).flatMap((g) =>
    g.items.flatMap((i) => i.tabs ?? [{ path: i.path, label: i.label }]),
  );
  const links = mode === "add" ? actions : destinations.filter((d) => d.label.toLowerCase().includes(query));
  const records = query
    ? data.rows.filter((r) => [r.title, r.description].join(" ").toLowerCase().includes(query)).slice(0, 10)
    : [];
  function open(next: NonNullable<typeof mode>) {
    if (isPlayback) return;
    setText("");
    setMode(next);
    ref.current?.showModal();
  }
  useEffect(() => {
    if (quick || isPlayback) return;
    function key(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.isContentEditable) return;
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open],[aria-modal=true]")
      ) {
        event.preventDefault();
        open("search");
      }
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [isPlayback, quick]);
  useEffect(() => {
    if (mode === "search") ref.current?.querySelector("input")?.focus();
  }, [mode]);
  if ((quick && !actions.length) || isPlayback) return null;
  return (
    <>
      {quick ? (
        <button className="aw-btn primary" onClick={() => open("add")}>
          <Plus size={17} />
          Quick add
        </button>
      ) : (
        <>
          <button
            aria-label="Search workspace"
            aria-keyshortcuts="Control+k Meta+k"
            className="aw-search"
            onClick={() => open("search")}
          >
            <Search size={17} />
            <span>Search workspace</span>
            <kbd>⌘ K</kbd>
          </button>
          {canVisitAdminPage(admin, "/admin/review") && (
            <button
              title="Pending reviews"
              aria-label="Pending reviews"
              className="aw-icon flex"
              onClick={() => open("reviews")}
            >
              <Bell size={19} />
            </button>
          )}
        </>
      )}
      <dialog
        ref={ref}
        aria-label={
          mode === "add" ? "Quick add" : mode === "reviews" ? "Pending reviews" : "Search workspace"
        }
        className="aw-dialog"
        onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); ref.current?.close(); } }}
        onClose={() => setMode(null)}
        onClick={(e) => {
          if (e.target === ref.current || (e.target as HTMLElement).closest("a")) ref.current?.close();
        }}
      >
        <div>
          <div className="aw-bar">
            <h2>
              {mode === "add" ? "Quick add" : mode === "reviews" ? "Pending reviews" : "Search workspace"}
            </h2>
            <button className="aw-icon flex" aria-label="Close" onClick={() => ref.current?.close()}>
              <X size={19} />
            </button>
          </div>
          {mode === "reviews" ? (
            <ReviewList data={data} compact />
          ) : (
            <>
              {mode === "search" && (
                <input
                  aria-label="Search sections and pending reviews"
                  type="search"
                  placeholder="Find sections and pending reviews"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              )}
              {links.map((d) => (
                <Link prefetch={false} key={d.path} href={d.path} className="aw-row">
                  {d.label}
                </Link>
              ))}
              {records.map((r) => (
                <Link key={r.href} href={r.href} className="aw-row">
                  <div>
                    <strong>{r.title}</strong>
                    <small>
                      {r.kind} · {r.status}
                    </small>
                  </div>
                </Link>
              ))}
              {mode === "search" && data.failures.length > 0 && (
                <p className="aw-error">
                  Some reviews are unavailable. <button onClick={data.refresh}>Retry</button>
                </p>
              )}
              {!records.length && !links.length && (
                <p className="aw-empty">{data.loading ? "Searching…" : "No matches"}</p>
              )}
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
