"use client";
import { revealRecord } from "@/components/admin/workspace/target";
import { useState } from "react";
import { api, Application, label } from "./data";
import { Panel, Pill, Stats } from "./ui";
export default function CreatorPipeline({
  applications,
  onRefresh,
  canManage,
}: {
  applications: Application[];
  onRefresh: () => Promise<void>;
  canManage: boolean;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const filtered = applications.filter(
    (a) =>
      (status === "all" || a.status === status) &&
      `${a.name} ${a.email} ${a.film_title} ${a.company} ${a.latest_source.source}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <>
      <Stats
        values={[
          {
            label: "Creator applications",
            value: applications.length,
            note: "Across all outreach sources",
            color: "#1684ef",
          },
          {
            label: "Awaiting review",
            value: applications.filter((a) => a.status === "new").length,
            note: "Give each introduction an owner",
            color: "#f12f7a",
          },
          {
            label: "In conversation",
            value: applications.filter((a) =>
              ["reviewing", "contacted"].includes(a.status),
            ).length,
            note: "Reviewing or contacted",
            color: "#f68812",
          },
          {
            label: "Approved",
            value: applications.filter((a) => a.status === "approved").length,
            note: "Approval does not create a film account",
            color: "#42cba4",
          },
        ]}
      />
      <div className="zb-toolbar">
        <input
          aria-label="Search creator applications"
          placeholder="Search creators, films, emails or sources…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Filter application status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {["all", "new", "reviewing", "contacted", "approved", "declined"].map(
            (s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ),
          )}
        </select>
        <a
          className="zb-button"
          href="/creators/apply/"
          target="_blank"
          rel="noreferrer"
        >
          View public creator page ↗
        </a>
      </div>
      <Panel title={`${filtered.length} applications`}>
        {filtered.map((a) => (
          <Review
            key={`${a.id}-${a.status}-${a.review_notes}`}
            application={a}
            onRefresh={onRefresh}
            canManage={canManage}
          />
        ))}
        {!filtered.length && (
          <div className="zb-empty">
            No applications match this view. Share your platform-specific
            campaign links to start the creator pipeline.
          </div>
        )}
      </Panel>
      <p className="zb-notice">
        Application information is restricted to Zuimi admins. Creator
        selection, rights verification and distribution terms remain separate
        review steps.
      </p>
    </>
  );
}
function Review({
  application: a,
  onRefresh,
  canManage,
}: {
  application: Application;
  onRefresh: () => Promise<void>;
  canManage: boolean;
}) {
  const [status, setStatus] = useState(a.status);
  const [notes, setNotes] = useState(a.review_notes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function save() {
    setBusy(true);
    setError("");
    try {
      await api(`applications/${a.id}/review/`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          review_notes: notes,
          updated_at: a.updated_at,
        }),
      });
      setMessage("Review saved.");
      await onRefresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const details = [
    ["Applicant", a.name],
    ["Email", a.email],
    ["Phone", a.phone || "Not supplied"],
    ["Organisation", a.company || "Independent"],
    ["Country / role", `${a.country} / ${a.role}`],
    ["Film / stage", `${a.film_title} / ${a.film_stage}`],
    ["Genre", a.genre],
    ["Synopsis", a.synopsis],
    ["First source", `${a.first_source.source} · ${a.first_source.name}`],
    ["Latest source", `${a.latest_source.source} · ${a.latest_source.name}`],
    [
      "Referring host",
      a.latest_source.referrer || "Not supplied by the browser",
    ],
    [
      "Submitted",
      new Date(a.created_at).toLocaleString("en-GB", {
        timeZone: "Africa/Lagos",
      }) + " · Lagos",
    ],
    [
      "Confirmations",
      `${a.rights_confirmed ? "Rights represented" : "Rights unconfirmed"} · ${a.consent ? "Review/contact consent given" : "No consent"}`,
    ],
  ];
  return (
    <details className="zb-review" id={`application-${a.id}`} ref={revealRecord} tabIndex={-1}>
      <summary>
        <div>
          {a.film_title}
          <p className="zb-muted mt-2">
            {a.name} · {a.country} · {a.latest_source.source}
          </p>
        </div>
        <Pill status={a.status} />
      </summary>
      <dl>
        {details.map(([k, v]) => (
          <div className="contents" key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        {a.portfolio_url && (
          <>
            <dt>Portfolio / trailer</dt>
            <dd>
              <a href={a.portfolio_url} target="_blank" rel="noreferrer">
                Open submitted link ↗
              </a>
            </dd>
          </>
        )}
      </dl>
      <fieldset className="zb-fields" disabled={!canManage}>
        <label className="zb-field">
          Review status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {["new", "reviewing", "contacted", "approved", "declined"].map(
              (s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ),
            )}
          </select>
        </label>
        <label className="zb-field zb-field-full">
          Internal review / next follow-up
          <textarea
            value={notes}
            maxLength={10000}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
      </fieldset>
      {error && (
        <div role="alert" className="zb-error">
          {error}
        </div>
      )}
      {message && (
        <p role="status" className="zb-success">
          {message}
        </p>
      )}
      {canManage && <button
        disabled={busy}
        className="zb-button zb-gradient mt-4"
        onClick={() => void save()}
      >
        {busy ? "Saving…" : "Save review"}
      </button>}
    </details>
  );
}
