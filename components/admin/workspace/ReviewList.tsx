"use client";
import "./records.css";
import { ChevronRight, Clapperboard, Flag, UserRoundCheck, Inbox, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { type Review, type Reviews, useReviews } from "./useReviews";

export function Thumbnail({ row }: { row: Pick<Review, "kind" | "poster"> }) {
  const Icon = { Film: Clapperboard, Application: UserRoundCheck, Report: Flag }[row.kind];
  return row.poster ? (
    <img className="aw-poster" alt="" src={row.poster} loading="lazy" referrerPolicy="no-referrer" />
  ) : (
    <span className="aw-tile" data-kind={row.kind}>
      <Icon size={18} />
    </span>
  );
}
export function ReviewList({ data, compact = false }: { data: Reviews; compact?: boolean }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("All");
  const rows = data.rows.filter(
    (r) =>
      (kind === "All" || kind === r.kind) &&
      [r.title, r.description, r.status].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section className="aw-card">
      {compact ? (
        <div className="aw-bar">
          <h2>
            Needs review{" "}
            {!data.loading && !data.failures.length && <span className="aw-count">{data.total}</span>}
          </h2>
          <Link href="/admin/review">View all</Link>
        </div>
      ) : (
        <div className="aw-filters">
          <input
            type="search"
            placeholder="Search loaded reviews"
            aria-label="Search reviews"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select aria-label="Review type" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="All">All types</option>
            {Array.from(new Set(data.rows.map((r) => r.kind))).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
      )}
      {data.failures.length > 0 && (
        <p role="alert" className="aw-error">
          Could not load {data.failures.map((s) => s.label).join(", ")}.{" "}
          <button onClick={data.refresh}>Retry</button>
        </p>
      )}
      {(compact ? rows.slice(0, 4) : rows).map((row) => (
        <Link key={row.href} className="aw-row" href={row.href} prefetch={false}>
          <Thumbnail row={row} />
          <div>
            <strong>{row.title}</strong>
            <small>
              {row.kind} · {compact ? row.status : row.description}
            </small>
          </div>
          {!compact && (
            <>
              <time className="hidden text-sm text-slate-500 md:block">
                {new Date(row.date).toLocaleDateString("en-GB")}
              </time>
              <span className="aw-pill">{row.status}</span>
            </>
          )}
          <ChevronRight size={16} />
        </Link>
      ))}
      {data.loading ? (
        <p className="aw-empty" role="status">
          Loading reviews…
        </p>
      ) : (
        !rows.length &&
        !data.failures.length && (
          <p className="aw-empty">
            <Inbox />
            {query || kind !== "All" ? "No matches in loaded reviews" : "No outstanding reviews"}
          </p>
        )
      )}
      {!compact && data.more && (
        <button className="aw-btn my-4" disabled={data.busy} onClick={() => void data.loadMore()}>
          Load more reports
        </button>
      )}
    </section>
  );
}
export default function ReviewQueue() {
  const data = useReviews();
  return (
    <>
      <div className="aw-heading">
        <h1>Review queue</h1>
        <button className="aw-btn" onClick={data.refresh}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>
      <ReviewList data={data} />
    </>
  );
}
