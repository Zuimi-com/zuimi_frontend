"use client";
import Link from "next/link";
import { useMemo, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Clapperboard,
  Download,
  Flag,
  History,
  Mail,
  PenLine,
  Users,
  UserRoundCheck,
  type LucideIcon,
} from "lucide-react";
import { axiosInstance } from "@/lib/axios";
import { useGetNewsletterSummary, useGetSubscribers } from "../service/newsletter";
import { useAdminAuth } from "../context/admin-auth-context";
import { canVisitAdminPage, hasAdminPermission } from "../permissions";
import { dailyActivity, exportCsv } from "../activity";
import { useAdminTutorial } from "@/components/admin/tutorials/AdminTutorialProvider";
import Commands from "@/components/admin/workspace/Commands";
import Growth, { Trend } from "@/components/admin/workspace/Growth";
import { ReviewList, Thumbnail } from "@/components/admin/workspace/ReviewList";
import { useReviews, filmStatus } from "@/components/admin/workspace/useReviews";
import "./overview.css";

type Metric = {
  label: string;
  icon: LucideIcon;
  value?: number;
  note: string;
  color: string;
  href?: string;
  trend?: number[];
};
type Event = { id: number; actor: string | null; action: string; created_at: string };
function MetricCard({ item }: { item: Metric }) {
  const content = (
    <>
      <span>
        <i>
          <item.icon size={17} />
        </i>
        {item.label}
      </span>
      <strong>{item.value?.toLocaleString() ?? "—"}</strong>
      <small>{item.note}</small>
      {item.trend?.some(Boolean) && (
        <div className="aw-spark">
          <Trend values={item.trend} />
        </div>
      )}
    </>
  );
  const style = { "--tone": item.color } as CSSProperties;
  return item.href ? (
    <Link prefetch={false} className="aw-card aw-metric" style={style} href={item.href}>
      {content}
    </Link>
  ) : (
    <div className="aw-card aw-metric" style={style}>
      {content}
    </div>
  );
}

function Activity() {
  const { admin } = useAdminAuth();
  const { data, isError, refetch } = useQuery({
    queryKey: ["workspace", admin?.id, "audit"],
    retry: 1,
    queryFn: async () =>
      (await axiosInstance.get<{ events: Event[] }>("/dashboard-admins/audit")).data.events.slice(0, 4),
  });
  return (
    <section className="aw-card">
      <div className="aw-bar">
        <h2>Recent activity</h2>
        <Link href="/admin/audit">Audit history</Link>
      </div>
      {isError ? (
        <p className="aw-error">
          Activity unavailable. <button onClick={() => void refetch()}>Retry</button>
        </p>
      ) : data?.length ? (
        data.map((event) => (
          <Link key={event.id} href="/admin/audit" className="aw-row">
            <span className="aw-tile">
              <History size={17} />
            </span>
            <div>
              <strong>{event.action.replace(/[._-]/g, " ")}</strong>
              <small>
                {event.actor ?? "Former admin"} · {new Date(event.created_at).toLocaleString("en-GB")}
              </small>
            </div>
          </Link>
        ))
      ) : (
        <p className="aw-empty">{data ? "No recorded activity" : "Loading activity…"}</p>
      )}
    </section>
  );
}

export default function DashboardStats() {
  const { admin } = useAdminAuth();
  const { isPlayback } = useAdminTutorial();
  const can = (s: string) => !isPlayback && hasAdminPermission(admin, s);
  const reviews = useReviews();
  const summary = useGetNewsletterSummary(!isPlayback);
  const subscribers = useGetSubscribers(can("newsletter"));
  const dates = useMemo(() => subscribers.data?.map((row) => row.subscribed_at) ?? [], [subscribers.data]);
  const week = dailyActivity(dates, 7).current;
  const totals = isPlayback
    ? { subscriber_count: 2500, draft_count: 3, queued_count: 1, sent_count: 24 }
    : summary.data;
  const stats: Metric[] = [
    {
      label: "Subscribers",
      icon: Users,
      value: totals?.subscriber_count,
      color: "#6854ec",
      href: can("newsletter") ? "/admin/subscribers" : undefined,
      note:
        can("newsletter") && subscribers.data
          ? "+" + week.reduce((a, b) => a + b, 0) + " joined in 7 days"
          : "Newsletter recipients",
      trend: can("newsletter") ? week : undefined,
    },
  ];
  if (can("creators"))
    stats.push({
      label: "Applications",
      icon: UserRoundCheck,
      value: reviews.applications?.length,
      note: reviews.applications
        ? reviews.rows.filter((r) => r.kind === "Application").length + " awaiting review"
        : "Creator applications",
      color: "#148369",
      href: "/admin/creator-applications",
      trend: dailyActivity(reviews.applications?.map((a) => a.created_at) ?? [], 7).current,
    });
  if (can("catalog"))
    stats.push({
      label: "Films",
      icon: Clapperboard,
      value: reviews.movies?.length,
      note: reviews.videos
        ? reviews.rows.filter((r) => r.kind === "Film").length + " to review"
        : "Film catalogue",
      color: "#c76d0b",
      href: "/admin/movies",
      trend: dailyActivity(reviews.videos?.map((a) => a.created_at) ?? [], 7).current,
    });
  if (can("reports"))
    stats.push({
      label: "Open reports",
      icon: Flag,
      value: reviews.reportCount,
      note: "Pending moderation",
      color: "#ce3d60",
      href: "/admin/reports",
    });
  const mail: Metric[] = [
    {
      label: "Draft newsletters",
      value: totals?.draft_count,
      note: "Saved drafts",
      icon: PenLine,
      color: "#6154b9",
    },
    {
      label: "Queued newsletters",
      value: totals?.queued_count,
      note: "Awaiting delivery",
      icon: Mail,
      color: "#bb660d",
    },
    {
      label: "Newsletters sent",
      value: totals?.sent_count,
      note: "Completed sends",
      icon: Mail,
      color: "#138061",
    },
  ];
  const metrics = [...stats, ...mail].slice(0, 4);
  const recent = [...(reviews.videos ?? [])]
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
    .slice(0, 4);
  const canReview = canVisitAdminPage(admin, "/admin/review");
  return (
    <>
      <div className="aw-heading">
        <h1>Dashboard</h1>
        <div className="aw-actions">
          {!isPlayback && (
            <button
              className="aw-btn"
              onClick={() =>
                exportCsv("zuimi-dashboard", [
                  ["Metric", "Total"],
                  ...[...stats, ...mail].map((m) => [m.label, m.value ?? "Unavailable"]),
                ])
              }
            >
              <Download size={16} />
              Export CSV
            </button>
          )}
          {!isPlayback ? (
            <Commands quick />
          ) : (
            hasAdminPermission(admin, "newsletter", "manage") && (
              <Link
                className="aw-btn primary"
                href="/admin/compose-letter"
                data-tutorial="admin-compose-shortcut"
                onClick={(e) => isPlayback && e.preventDefault()}
              >
                <PenLine size={16} />
                Compose letter
              </Link>
            )
          )}
        </div>
      </div>
      {summary.isError && !isPlayback && (
        <p className="aw-error" role="alert">
          Newsletter activity unavailable. <button onClick={() => void summary.refetch()}>Retry</button>
        </p>
      )}
      <section className="aw-stats" data-tutorial="admin-dashboard-stats">
        {metrics.map((item) => (
          <MetricCard key={item.label} item={item} />
        ))}
      </section>
      {!isPlayback && (
        <div className="aw-grid">
          {can("newsletter") &&
            (subscribers.isError ? (
              <section className="aw-card">
                <div className="aw-bar">
                  <h2>Subscriber growth</h2>
                </div>
                <p className="aw-error">
                  Signups unavailable. <button onClick={() => void subscribers.refetch()}>Retry</button>
                </p>
              </section>
            ) : subscribers.isPending ? (
              <section className="aw-card aw-empty" role="status">
                Loading signups…
              </section>
            ) : (
              <Growth timestamps={dates} />
            ))}
          {canReview && <ReviewList data={reviews} compact />}
          {can("catalog") && (
            <section className="aw-card">
              <div className="aw-bar">
                <h2>Recent uploads</h2>
                <Link href="/admin/movies">View films</Link>
              </div>
              {recent.length ? (
                recent.map((a) => (
                  <Link
                    key={a.id}
                    href={`/admin/movies#asset-${encodeURIComponent(a.id)}`}
                    className="aw-row"
                  >
                    <Thumbnail row={{ kind: "Film", poster: reviews.posters.get(a.movie) }} />
                    <div>
                      <strong>{a.movie_title}</strong>
                      <small>{new Date(a.updated_at).toLocaleDateString("en-GB")}</small>
                    </div>
                    <span className="aw-pill" data-status={a.status}>
                      {filmStatus(a)}
                    </span>
                  </Link>
                ))
              ) : (
                <p className="aw-empty">
                  {reviews.videos
                    ? "No film uploads yet"
                    : reviews.loading
                      ? "Loading uploads…"
                      : "Uploads unavailable"}
                </p>
              )}
            </section>
          )}
          {can("audit") && <Activity />}
          {stats.length > 1 && (
            <section className="aw-card">
              <div className="aw-bar">
                <h2>Newsletter activity</h2>
                {can("newsletter") && <Link href="/admin/newsletter">View all</Link>}
              </div>
              {mail.map((m) => (
                <div key={m.label} className="aw-row">
                  <span className="aw-tile">
                    <m.icon size={17} />
                  </span>
                  <div>{m.label}</div>
                  <b>{m.value?.toLocaleString() ?? "—"}</b>
                </div>
              ))}
            </section>
          )}
        </div>
      )}
    </>
  );
}
