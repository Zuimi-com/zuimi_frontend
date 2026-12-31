"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { hasAdminPermission } from "@/features/dashboard/permissions";
import { useSupportDesk } from "@/store/use-support-desk";
import {
  useCommunityReports,
  useCommunityReport,
  useDecideReport,
  useReopenReport,
  DECISIONS_FOR,
  canHaveEndDate,
  type CommunityReport,
  type ReportFilters,
  type ReportDecision,
} from "@/features/dashboard/service/reports";
import { revealRecord } from "@/components/admin/workspace/target";
import { Desk, Badge, List, Result, Modal, Reason, deskPath, useDesk, when } from "../support/desk";
import "../support/desk.css";

const labels = {
  dismiss: "Dismiss report",
  mark_spoiler: "Mark as spoiler",
  remove_content: "Remove content",
  restrict_user: "Restrict author",
  suspend_user: "Suspend author",
  shadow_ban_user: "Shadow ban author",
  close_community: "Close film community",
};
const kinds = { post: "Post", comment: "Comment", person: "Person", film: "Film community" };
export default function AdminReportsPage() {
  const params = useSearchParams();
  const page = Number(params.get("page"));
  return <Queue key={params.toString()} initialPage={Number.isSafeInteger(page) && page > 0 ? page : null} />;
}
function Queue({ initialPage }: { initialPage: number | null }) {
  const { reports, setFilters } = useSupportDesk();
  const [linked, setLinked] = useState(!!initialPage);
  const filters: ReportFilters = linked
    ? { status: "pending", target: "all", page: initialPage! }
    : { status: reports.status || "pending", target: reports.target || "all", page: reports.page || 1 };
  function change(v: ReportFilters) {
    if (linked) {
      window.history.replaceState(null, "", "/admin/reports");
      setLinked(false);
    }
    setFilters("reports", { ...filters, page: 1, ...v });
  }
  const query = useCommunityReports(filters);
  return (
    <Desk
      title="Community reports"
      summary="Review reports together when they concern the same person, post or film."
    >
      <List
        query={query}
        page={filters.page}
        onPage={(page) => change({ page })}
        empty="No reports in this view"
        filters={
          <>
            <select
              aria-label="Report status"
              value={filters.status}
              onChange={(e) => change({ status: e.target.value as ReportFilters["status"] })}
            >
              <option value="pending">Pending</option>
              <option value="resolved">Resolved</option>
            </select>
            <select
              aria-label="Reported item"
              value={filters.target}
              onChange={(e) => change({ target: e.target.value as ReportFilters["target"] })}
            >
              <option value="all">All reports</option>
              <option value="content">Posts and comments</option>
              <option value="person">People</option>
              <option value="film">Film communities</option>
            </select>
          </>
        }
      >
        {query.data?.results.map((item) => (
          <Report key={item.id} item={item} />
        ))}
      </List>
    </Desk>
  );
}
function Report({ item: r }: { item: CommunityReport }) {
  const { admin } = useAdminAuth(),
    { manage } = useDesk();
  const [open, set] = useState(false),
    [evidence, show] = useState(false);
  const detail = useCommunityReport(evidence ? r.id : null);
  const a = r.author,
    t = r.target;
  return (
    <article id={"report-" + r.id} tabIndex={-1} ref={revealRecord} className="sd-block">
      <div className="sd-between">
        <div className="sd-buttons">
          <Badge tone={r.resolved ? "good" : "waiting"}>{kinds[t.type]}</Badge>
          <b>{r.reason}</b>
        </div>
        <small>{when(r.created_at)}</small>
      </div>
      {t.title && <h3>{t.title}</h3>}
      {a && (
        <div className="sd-buttons">
          {hasAdminPermission(admin, "support") ? (
            <Link href={deskPath("users", a.id)}>{a.name}</Link>
          ) : (
            a.name
          )}
          {a.restricted && <Badge>Restricted</Badge>}
          {a.suspended && <Badge>Suspended</Badge>}
          {a.shadow_banned && <Badge>Shadow banned</Badge>}
        </div>
      )}
      {t.body && <p className="whitespace-pre-wrap">{t.body}</p>}
      <div className="sd-buttons">
        {t.removed && <Badge tone="bad">{t.type === "film" ? "Community closed" : "Removed"}</Badge>}
        {t.deleted && <Badge>Deleted</Badge>}
        {t.spoiler && <Badge>Spoiler</Badge>}
        {r.details}
      </div>
      {r.resolved && (
        <p>
          <b>{r.decision && labels[r.decision]}</b> · {r.decision_reason}
        </p>
      )}
      <div className="sd-between">
        <button className="sd-text" aria-expanded={evidence} onClick={() => show(!evidence)}>
          {evidence ? "Hide evidence" : "View evidence"} ({r.report_count || 1})
        </button>
        {manage("reports") && (
          <button className="aw-btn" onClick={() => set(true)}>
            {r.resolved ? "Undo decision" : "Review"}
          </button>
        )}
      </div>
      {evidence && (
        <Result query={detail}>
          {detail.data?.reports.map((x) => (
            <div className="sd-line" key={x.id}>
              <b>{x.reason}</b>
              {x.details}
              <small>
                {x.reporter} · {when(x.created_at)}
              </small>
            </div>
          ))}
        </Result>
      )}
      {open && manage("reports") && <Review key={String(r.resolved)} item={r} close={() => set(false)} />}
    </article>
  );
}
function Review({ item: r, close }: { item: CommunityReport; close: () => void }) {
  const [reason, R] = useState(""),
    [decision, D] = useState<ReportDecision>("dismiss"),
    [days, N] = useState("");
  const decide = useDecideReport(),
    reopen = useReopenReport();
  const timed = canHaveEndDate(decision);
  const data = { id: r.id, reason: reason.trim() };
  return (
    <Modal
      title={r.resolved ? "Undo decision" : "Review report"}
      action={r.resolved ? "Undo and reopen" : "Confirm decision"}
      disabled={data.reason.length < 10}
      close={close}
      success={r.resolved ? "Reports reopened" : "Decision recorded"}
      submit={() =>
        r.resolved
          ? reopen.mutateAsync(data)
          : decide.mutateAsync({ ...data, decision, ...(timed ? { days: days ? Number(days) : null } : {}) })
      }
    >
      <p>
        <b>{r.target.title || r.author?.name || r.reason}</b>
      </p>
      {r.resolved ? (
        <p>This will reopen the linked reports and reverse the decision where possible.</p>
      ) : (
        <>
          <p>
            This decision settles all pending reports about this item. Criticism of a film alone is not a
            violation.
          </p>
          <label>
            Action
            <select value={decision} onChange={(e) => D(e.target.value as ReportDecision)}>
              {DECISIONS_FOR[r.target.type].map((d) => (
                <option key={d} value={d}>
                  {labels[d]}
                </option>
              ))}
            </select>
          </label>
          {timed && (
            <label>
              Limit in days
              <input
                type="number"
                min={1}
                max={365}
                value={days}
                onChange={(e) => N(e.target.value)}
                placeholder="Leave empty for no expiry"
              />
            </label>
          )}
        </>
      )}
      <Reason value={reason} change={R} />
    </Modal>
  );
}
