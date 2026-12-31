"use client";

import { CalendarDays } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { dailyActivity } from "@/features/dashboard/activity";
import "./growth.css";

function curve(values: number[], max: number) {
  const y = (v: number) => 100 - (100 * v) / max;
  const unit = 300 / (values.length - 1);
  return values.reduce((path, v, i) => {
    if (i === 0) return "M0 " + y(v);
    const mid = (i - 0.5) * unit;
    return path + ` C${mid} ${y(values[i - 1])} ${mid} ${y(v)} ${i * unit} ${y(v)}`;
  }, "");
}
export function Trend({
  values,
  previous,
  maximum,
}: {
  values: number[];
  previous?: number[];
  maximum?: number;
}) {
  const id = useId();
  const max = maximum ?? Math.max(...values, 1);
  const path = curve(values, max);
  return (
    <svg viewBox="0 0 300 100" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity=".24" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={path + " V100 H0 Z"} fill={`url(#${id})`} />
      {previous && (
        <path
          d={curve(previous, max)}
          fill="none"
          stroke="#aaaec2"
          strokeWidth="2"
          strokeDasharray="5 5"
          vectorEffect="non-scaling-stroke"
        />
      )}
      <path
        className="aw-line"
        pathLength={1}
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={previous ? 3 : 2}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
export default function Growth({ timestamps }: { timestamps: string[] }) {
  const [period, setPeriod] = useState(30);
  const [point, setPoint] = useState<number | null>(null);
  const { labels, current, previous } = useMemo(
    () => dailyActivity(timestamps, period),
    [timestamps, period],
  );
  const max = Math.max(4, Math.ceil(Math.max(...current, ...previous) / 4) * 4);
  const total = sum(current),
    prior = sum(previous);
  const idx = point ?? period - 1;
  const left = (100 * idx) / (period - 1);
  return (
    <section className="aw-card aw-growth">
      <div className="aw-bar">
        <h2>Subscriber growth</h2>
        <label>
          <CalendarDays size={15} />
          <select
            aria-label="Date range"
            value={period}
            onChange={(e) => {
              setPoint(null);
              setPeriod(+e.target.value);
            }}
          >
            {[7, 14, 30].map((d) => (
              <option key={d} value={d}>
                Last {d} days
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="aw-legend">
        <span>This period</span>
        <span>Previous period</span>
        <strong>{total.toLocaleString()} new</strong>
        {prior > 0 && (
          <b data-down={total < prior}>
            {total > prior ? "+" : ""}
            {((total / prior - 1) * 100).toFixed(1)}%
          </b>
        )}
      </div>
      <div
        className="aw-chart"
        role="slider"
        aria-label="Daily signups in Lagos time"
        tabIndex={0}
        aria-valuenow={idx + 1}
        aria-valuemin={1}
        aria-valuemax={period}
        aria-valuetext={`${labels[idx]}, ${current[idx]} signups, ${previous[idx]} previous`}
        onPointerMove={(e) => {
          const { x, width } = e.currentTarget.getBoundingClientRect();
          setPoint(Math.max(0, Math.min(period - 1, Math.round(((e.clientX - x) / width) * (period - 1)))));
        }}
        onPointerLeave={() => setPoint(null)}
        onFocus={() => setPoint(idx)}
        onBlur={() => setPoint(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            setPoint(Math.max(0, Math.min(period - 1, idx + (e.key === "ArrowRight" ? 1 : -1))));
          }
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="aw-axis" style={{ top: i * 25 + "%" }}>
            <span>{max - (i * max) / 4}</span>
          </div>
        ))}
        <Trend key={period} values={current} previous={previous} maximum={max} />
        {point !== null && (
          <div className="aw-hair" style={{ left: left + "%" }}>
            <i style={{ top: 100 - (current[idx] * 100) / max + "%" }} />
            <div style={left > 55 ? { right: 12 } : { left: 12 }}>
              {dateLabel(labels[idx])} · WAT<strong>{current[idx]} {current[idx] === 1 ? "signup" : "signups"}</strong>
              {previous[idx]} previous
            </div>
          </div>
        )}
      </div>
      <div className="aw-dates">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i}>{dateLabel(labels[Math.round(((period - 1) * i) / 5)])}</span>
        ))}
      </div>
    </section>
  );
}
