"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight, RefreshCw, Search, X, Inbox } from "lucide-react";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { hasAdminPermission } from "@/features/dashboard/permissions";
import { notFound, refused, supportErrorText, type Page } from "@/features/dashboard/service/support/shared";
import { useAdminTutorial } from "@/components/admin/tutorials/AdminTutorialProvider";
import toast from "react-hot-toast";

export const when = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Lagos",
      }) + " WAT"
    : "—";
export const money = (kobo: number) =>
  (kobo / 100).toLocaleString("en-NG", { style: "currency", currency: "NGN" });
export const deskPath = (area: "users" | "payments" | "cases", id: string | number) =>
  "/admin/support" + (area === "cases" ? "" : "/" + area) + "?id=" + encodeURIComponent(id);
export function useDesk() {
  const { admin } = useAdminAuth();
  const { isPlayback } = useAdminTutorial();
  const path = usePathname(),
    router = useRouter();
  const raw = useSearchParams().get("id");
  const id = raw && /^[a-zA-Z0-9_=-][a-zA-Z0-9_.=-]{0,254}$/.test(raw) ? raw : null;
  return {
    admin,
    id,
    back: () => router.replace(path, { scroll: false }),
    go: (url: string) => router.push(url, { scroll: false }),
    manage: (section = "support") => !isPlayback && hasAdminPermission(admin, section, "manage"),
  };
}

export function Badge({ children, tone = "" }: { children: ReactNode; tone?: string }) {
  return (
    <span className="sd-tag" data-tone={tone}>
      {children}
    </span>
  );
}
type Query = {
  data?: unknown;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
  isFetching: boolean;
  isPlaceholderData?: boolean;
};
export function Result({ query, children }: { query: Query; children: ReactNode }) {
  // A failed refresh must not throw away a half-written reply or an open dialog.
  const keep = query.data !== undefined && !query.isPlaceholderData && !refused(query.error);
  const problem = query.isError && (
    <div className={keep ? "sd-warn" : "sd-note"} role="alert">
      {supportErrorText(query.error)}{" "}
      <button className="aw-btn" onClick={() => query.refetch()}>
        Retry
      </button>
    </div>
  );
  if (problem && !keep) return problem;
  if (query.isPending || query.isPlaceholderData)
    return (
      <p className="sd-note" role="status">
        Loading…
      </p>
    );
  return (
    <>
      {problem}
      {children}
    </>
  );
}
export function Desk({
  title,
  summary,
  actions,
  children,
}: {
  title: string;
  summary?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="sd">
      <div className="aw-heading">
        <div>
          <h1>{title}</h1>
          {summary && <p className="sd-sub">{summary}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}
export function List({
  query,
  filters,
  value,
  search,
  hint,
  page = 1,
  onPage,
  children,
  empty,
  selected = false,
}: {
  query: Query & { data?: Page<unknown> };
  filters?: ReactNode;
  value?: string;
  search?: (q: string) => void;
  hint?: string;
  page?: number;
  onPage: (page: number) => void;
  children: ReactNode;
  empty: string;
  selected?: boolean;
}) {
  const data = query.data;
  // Settling the last item on a page leaves that page empty, and the server then answers 404.
  const pastTheEnd = page > 1 && notFound(query.error);
  useEffect(() => {
    if (pastTheEnd) onPage(page - 1);
  }, [pastTheEnd, page, onPage]);
  return (
    <section className="sd-panel sd-list" aria-label="Results" data-selected={selected}>
      <div className="sd-tools">
        {search && (
          <form
            key={value}
            onSubmit={(e) => {
              e.preventDefault();
              search(String(new FormData(e.currentTarget).get("term") ?? "").trim());
            }}
          >
            <input
              name="term"
              type="search"
              aria-label={hint}
              placeholder={hint}
              defaultValue={value}
              onChange={(e) => {
                if (!e.target.value && value) search("");
              }}
            />
            <button aria-label="Search">
              <Search size={17} />
            </button>
          </form>
        )}
        <button
          className="aw-btn"
          aria-label="Refresh results"
          disabled={query.isFetching}
          onClick={() => query.refetch()}
        >
          <RefreshCw size={15} />
        </button>
        {filters}
      </div>
      <Result query={query}>
        {data?.results.length ? (
          children
        ) : (
          <div className="sd-note">
            <Inbox size={24} />
            {empty}
          </div>
        )}
      </Result>
      {data && !query.isPlaceholderData && !query.isError && (
        <footer className="sd-footer">
          <span aria-live="polite">
            {data.count.toLocaleString()} {data.count === 1 ? "result" : "results"} · Page {page}
          </span>
          <button aria-label="Previous page" disabled={!data.previous} onClick={() => onPage(page - 1)}>
            <ChevronLeft size={18} />
          </button>
          <button aria-label="Next page" disabled={!data.next} onClick={() => onPage(page + 1)}>
            <ChevronRight size={18} />
          </button>
        </footer>
      )}
    </section>
  );
}
export function Panel({ label, query, children }: { label: string; query: Query; children: ReactNode }) {
  const { back } = useDesk();
  const top = useRef<HTMLElement>(null);
  useEffect(() => {
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <section ref={top} tabIndex={-1} className="sd-panel sd-detail" aria-label={label}>
      <div className="sd-bar">
        <button onClick={back}>
          <ArrowLeft size={16} />
          Back to list
        </button>
        <button disabled={query.isFetching} onClick={() => query.refetch()}>
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>
      <Result query={query}>{children}</Result>
    </section>
  );
}
export function Modal({
  title,
  children,
  close,
  submit,
  action,
  success,
  disabled = false,
  danger = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  /** Return text to show it instead of the success message. */
  submit: () => Promise<unknown>;
  action: string;
  success: string;
  disabled?: boolean;
  danger?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="sd-modal"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || disabled) return;
          setBusy(true);
          setError("");
          try {
            const outcome = await submit();
            if (typeof outcome === "string") toast(outcome);
            else toast.success(success);
            close();
          } catch (err) {
            setError(supportErrorText(err));
            setBusy(false);
          }
        }}
      >
        <header>
          <h2>{title}</h2>
          <button type="button" aria-label="Close" disabled={busy} onClick={close}>
            <X size={18} />
          </button>
        </header>
        <fieldset disabled={busy}>{children}</fieldset>
        {error && (
          <p role="alert" className="sd-warn">
            {error}
          </p>
        )}
        <div className="sd-buttons">
          <button className="aw-btn" type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button disabled={busy || disabled} className={"aw-btn primary" + (danger ? " sd-danger" : "")}>
            {busy ? "Working…" : action}
          </button>
        </div>
      </form>
    </dialog>
  );
}
export function Reason({ value, change }: { value: string; change: (v: string) => void }) {
  return (
    <label>
      Reason for the audit log
      <textarea
        required
        minLength={10}
        maxLength={2000}
        value={value}
        onChange={(e) => change(e.target.value)}
        placeholder="Describe what you verified and why this action is needed."
      />
    </label>
  );
}
