"use client";

import { Clock, DoorOpen, Hourglass, Users, type LucideIcon } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";

import {
  useInsights,
  type InsightsFilters,
  type InsightsReport,
  type Plays,
  type Stop,
  type Usage,
} from "@/features/dashboard/service/insights";
import "@/components/admin/workspace/records.css";
import "@/features/dashboard/common/overview.css";
import "./insights.css";

/** 45s, 3m 20s, 2h 5m */
function time(seconds: number | null) {
  if (seconds === null) return "—";
  const whole = Math.round(seconds);
  if (whole < 60) return `${whole}s`;
  const minutes = Math.floor(whole / 60);
  if (minutes < 60) return whole % 60 ? `${minutes}m ${whole % 60}s` : `${minutes}m`;
  return minutes % 60 ? `${Math.floor(minutes / 60).toLocaleString()}h ${minutes % 60}m` : `${minutes / 60}h`;
}
const count = (value: number) => value.toLocaleString();
const share = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");

type Bar = { label: string; value: number; text: string; note?: string };

/** One measure, so one colour. The value is always written out beside its bar. */
function Bars({ rows, whole }: { rows: Bar[]; whole?: number }) {
  const most = whole || Math.max(...rows.map((row) => row.value), 1);
  return (
    <ul className="in-bars">
      {rows.map((row) => (
        <li key={row.label}>
          <span>{row.label}</span>
          <strong>{row.text}</strong>
          <div aria-hidden="true">
            <i style={{ width: `${Math.min(100, (row.value / most) * 100)}%` }} />
          </div>
          {row.note && <small>{row.note}</small>}
        </li>
      ))}
    </ul>
  );
}

function Card({ title, about, empty, children }: { title: string; about?: string; empty: boolean; children: ReactNode }) {
  return (
    <section className="aw-card in-card">
      <h2>{title}</h2>
      {about && <p>{about}</p>}
      {empty ? <p className="aw-empty">Nothing recorded in this period</p> : children}
    </section>
  );
}

function Tile({ icon: Icon, label, value, note }: { icon: LucideIcon; label: string; value: string; note: string }) {
  return (
    <div className="aw-card aw-metric" style={{ "--tone": "var(--accent)" } as CSSProperties}>
      <span>
        <i>
          <Icon size={17} />
        </i>
        {label}
      </span>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

const STOPS: [Stop, string][] = [
  ["first_quarter", "Left in the first quarter"],
  ["second_quarter", "Left in the second quarter"],
  ["third_quarter", "Left in the third quarter"],
  ["last_quarter", "Left in the last quarter"],
  ["finished", "Watched to the end"],
];

function PlaysCard({ title, plays, unmeasured }: { title: string; plays: Plays; unmeasured: string }) {
  const measured = plays.plays - plays.not_measured;
  return (
    <Card title={title} about={`${count(plays.plays)} plays by ${count(plays.people)} people`} empty={!plays.plays}>
      <Bars
        whole={measured}
        rows={STOPS.map(([key, label]) => ({
          label,
          value: plays.stopped_in[key],
          text: `${count(plays.stopped_in[key])} · ${share(plays.stopped_in[key], measured)}`,
        }))}
      />
      <p>
        Typical time watched: <b>{time(plays.typical_seconds)}</b>
        {plays.not_measured > 0 && `. ${count(plays.not_measured)} ${unmeasured}`}
      </p>
    </Card>
  );
}

function Platforms({ report }: { report: InsightsReport }) {
  const rows: [string, (usage: Usage) => string][] = [
    ["People", (usage) => count(usage.people)],
    ["Visits", (usage) => count(usage.visits)],
    ["Time in Zuimi", (usage) => time(usage.seconds)],
    ["Average visit", (usage) => time(usage.seconds_per_visit)],
  ];
  return (
    <Card title="Website and mobile app" empty={!report.web.visits && !report.mobile.visits}>
      <table className="in-table">
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Measure</span>
            </th>
            <th scope="col">Website</th>
            <th scope="col">Mobile app</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{value(report.web)}</td>
              <td>{value(report.mobile)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function Films({ films }: { films: InsightsReport["films"] }) {
  return (
    <Card
      title="Films viewed but not bought"
      about="People who opened a film’s page without having it. Gifts count as “now own it”."
      empty={!films.length}
    >
      <div role="region" aria-label="Films viewed but not bought" tabIndex={0} className="in-scroll">
        <table className="in-table">
          <thead>
            <tr>
              <th scope="col">Film</th>
              <th scope="col">Not bought</th>
              <th scope="col">Now own it</th>
              <th scope="col">Page views</th>
              <th scope="col">Time per view</th>
              <th scope="col">Trailer plays</th>
              <th scope="col">Trailer watched</th>
            </tr>
          </thead>
          <tbody>
            {films.map((film) => (
              <tr key={film.film}>
                <th scope="row">{film.title}</th>
                <td>
                  {count(film.not_bought)} of {count(film.viewers)}
                </td>
                <td>{count(film.now_own)}</td>
                <td>{count(film.views)}</td>
                <td>{time(film.seconds_per_view)}</td>
                <td>{count(film.trailer_plays)}</td>
                <td>{film.trailer_reached_percent === null ? "—" : `${film.trailer_reached_percent}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

const LEFT_AFTER = {
  opened: "Left before typing an amount",
  amount: "Left after typing an amount",
  method: "Left at the payment method (mobile)",
  checkout: "Went to Paystack but did not pay",
};

function Tokens({ tokens }: { tokens: InsightsReport["token_purchases"] }) {
  const step = (label: string, value: number, seconds?: number | null, what = ""): Bar => ({
    label,
    value,
    text: `${count(value)} · ${share(value, tokens.opened)}`,
    note: seconds === undefined || seconds === null ? undefined : `${time(seconds)} ${what}`,
  });
  const typical = tokens.typical_seconds;
  const lost = tokens.left.filter((row) => row.times);
  return (
    <Card title="Buying tokens" about="How far people get, and the typical time each step takes." empty={!tokens.opened}>
      <Bars
        whole={tokens.opened}
        rows={[
          step("Opened the screen", tokens.opened, typical.on_screen, "on the screen in all"),
          step("Typed an amount", tokens.entered_amount, typical.before_typing, "before typing"),
          step("Went to Paystack", tokens.went_to_paystack, typical.before_paystack, "before continuing"),
          step("Paid", tokens.paid, typical.on_paystack, "on Paystack’s page"),
        ]}
      />
      {lost.length > 0 && (
        <table className="in-table">
          <thead>
            <tr>
              <th scope="col">Where they left</th>
              <th scope="col">Times</th>
              <th scope="col">Typical time first</th>
            </tr>
          </thead>
          <tbody>
            {lost.map((row) => (
              <tr key={row.after}>
                <th scope="row">{LEFT_AFTER[row.after]}</th>
                <td>{count(row.times)}</td>
                <td>{time(row.typical_seconds)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p>
        {count(tokens.with_errors)} saw an error. {count(tokens.asked_someone)} asked someone else to pay.
      </p>
    </Card>
  );
}

function Report({ report }: { report: InsightsReport }) {
  const { total, film_purchases: buying, joining } = report;
  return (
    <>
      <div className="aw-stats">
        <Tile icon={Users} label="People" value={count(total.people)} note="Signed in and using Zuimi" />
        <Tile icon={DoorOpen} label="Visits" value={count(total.visits)} note="30 minutes away starts a new one" />
        <Tile icon={Clock} label="Time in Zuimi" value={time(total.seconds)} note="Only while it is on screen" />
        <Tile icon={Hourglass} label="Average visit" value={time(total.seconds_per_visit)} note="Time in Zuimi per visit" />
      </div>
      <div className="in-grid">
        <Card title="Time in each section" empty={!report.sections.length}>
          <Bars
            rows={report.sections.map((row) => ({
              label: row.label,
              value: row.seconds,
              text: time(row.seconds),
              note: `${count(row.people)} people · opened ${count(row.opened)} times`,
            }))}
          />
        </Card>
        <div className="in-stack">
          <Platforms report={report} />
          <Card title="Signing up" about="Visitors who reached each step." empty={joining.every((row) => !row.visitors)}>
            <Bars
              rows={joining.map((row) => ({
                label: row.label,
                value: row.visitors,
                text: count(row.visitors),
                note: row.seconds_per_view === null ? undefined : `${time(row.seconds_per_view)} on average`,
              }))}
            />
          </Card>
        </div>
        <div className="in-wide">
          <Films films={report.films} />
        </div>
        <PlaysCard title="Trailers played" plays={report.trailers} unmeasured="never started or opened on another site." />
        <PlaysCard title="Films played" plays={report.film_plays} unmeasured="never started." />
        <Tokens tokens={report.token_purchases} />
        <Card title="Buying a film" about="What happens after someone presses Buy." empty={!buying.opened}>
          <Bars
            whole={buying.opened}
            rows={[
              ["Bought it", buying.bought],
              ["Closed it", buying.left],
              ["Payment failed", buying.failed],
            ].map(([label, value]) => ({
              label: String(label),
              value: Number(value),
              text: `${count(Number(value))} · ${share(Number(value), buying.opened)}`,
            }))}
          />
          <p>
            {count(buying.short_of_tokens)} did not have enough tokens. Typical time deciding:{" "}
            <b>{time(buying.typical_seconds)}</b>
          </p>
        </Card>
      </div>
    </>
  );
}

export default function InsightsPage() {
  const [filters, setFilters] = useState<InsightsFilters>({ days: 30, platform: "" });
  const { data, isError, isPlaceholderData, refetch } = useInsights(filters);
  return (
    <>
      <div className="aw-heading">
        <h1>Viewer activity</h1>
        <div className="in-filters">
          <select
            aria-label="Period"
            value={filters.days}
            onChange={(event) => setFilters({ ...filters, days: Number(event.target.value) })}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <select
            aria-label="Platform"
            value={filters.platform}
            onChange={(event) => setFilters({ ...filters, platform: event.target.value as InsightsFilters["platform"] })}
          >
            <option value="">Web and mobile</option>
            <option value="web">Website</option>
            <option value="mobile">Mobile app</option>
          </select>
        </div>
      </div>
      {isError && (
        <p role="alert" className="aw-error">
          Viewer activity could not be loaded. <button onClick={() => void refetch()}>Retry</button>
        </p>
      )}
      {data ? (
        <div aria-busy={isPlaceholderData} style={{ opacity: isPlaceholderData ? 0.6 : 1 }}>
          <Report report={data} />
        </div>
      ) : (
        !isError && <p role="status">Loading viewer activity…</p>
      )}
    </>
  );
}
