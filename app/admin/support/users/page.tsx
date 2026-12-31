"use client";
import Actions from "./actions";
import Link from "next/link";
import { useState } from "react";
import {
  useSupportUsers,
  useSupportUser,
  type SupportUser,
  type UserFilters,
  type SupportUserDetail,
} from "@/features/dashboard/service/support/users";
import { useSupportDesk } from "@/store/use-support-desk";
import { initials } from "@/components/admin/navigation";
import { Badge, Desk, List, Panel, useDesk, deskPath, when, money } from "../desk";

function State({ user: u }: { user: SupportUser }) {
  if (u.deleted_at) return <Badge tone="bad">Deleted</Badge>;
  if (u.blocked_at) return <Badge tone="bad">Blocked</Badge>;
  if (u.limits.length) return <Badge tone="open">Limited</Badge>;
  if (u.awaiting_activation) return <Badge tone="waiting">Unverified</Badge>;
  return (
    <Badge tone={u.online ? "good" : ""}>{u.online ? "Online" : u.is_active ? "Offline" : "Inactive"}</Badge>
  );
}
export default function Users() {
  const { users: f, setFilters } = useSupportDesk(),
    { id } = useDesk();
  const change = (v: UserFilters) => setFilters("users", v);
  const query = useSupportUsers(f),
    detail = useSupportUser(id);
  return (
    <Desk
      title="User directory"
      summary={query.data && <>{query.data.online_count} active in the last 10 minutes</>}
    >
      <div className="sd-split">
        <List
          query={query}
          selected={!!id}
          hint="Name, email, phone, wallet or payment"
          value={f.q}
          search={(q) => change({ q })}
          page={f.page}
          onPage={(page) => change({ page })}
          empty="No matching users"
          filters={
            <select
              aria-label="Account filter"
              value={f.filter || "all"}
              onChange={(e) => change({ filter: e.target.value as UserFilters["filter"] })}
            >
              {["All", "Online", "Reported", "Limited", "Unverified", "Blocked", "Deleted"].map((k) => (
                <option key={k} value={k.toLowerCase()}>
                  {k}
                </option>
              ))}
            </select>
          }
        >
          {query.data?.results.map((u) => (
            <Link
              key={u.id}
              className="sd-row"
              prefetch={false}
              href={deskPath("users", u.id)}
              aria-current={id === u.id}
              scroll={false}
            >
              <span className="aw-avatar">{initials(u.name)}</span>
              <span className="sd-copy">
                <strong>{u.name}</strong>
                <small>{u.email}</small>
                {u.open_reports > 0 && <small>{u.open_reports} open reports</small>}
              </span>
              <State user={u} />
            </Link>
          ))}
        </List>
        {id && (
          <Panel key={id} query={detail} label="Viewer profile">
            {detail.data && <Profile user={detail.data} />}
          </Panel>
        )}
      </div>
    </Desk>
  );
}
function Profile({ user: u }: { user: SupportUserDetail }) {
  const [tab, set] = useState("Cases");
  const rows: Record<string, React.ReactNode[]> = {
    Cases: u.cases.map((c) => (
      <Link className="sd-line" key={c.id} href={deskPath("cases", c.id)}>
        #{c.id} · {c.subject}
        <small>
          {c.status} · {when(c.last_message_at)}
        </small>
      </Link>
    )),
    Payments: u.payments.map((p) => (
      <Link className="sd-line" key={p.reference} href={deskPath("payments", p.reference)}>
        {money(p.amount)} · {p.reference}
        <small>
          {p.fulfilled_at ? "Credited" : p.status} · {when(p.created_at)}
        </small>
      </Link>
    )),
    Wallet: u.transactions.map((r) => (
      <div className="sd-line" key={r.id}>
        <strong>{r.amount} tokens</strong>
        {r.description}
        <small>{when(r.created_at)}</small>
      </div>
    )),
    Films: u.films.map((f) => (
      <div className="sd-line" key={f.id}>
        {f.title}
        <small>
          {f.price} tokens · {when(f.owned_since)}
        </small>
      </div>
    )),
    Reports: u.reports.map((r) => (
      <div className="sd-line" key={r.id}>
        {r.kind} · {r.reason}
        <small>
          {r.resolved ? r.decision.replaceAll("_", " ") : "Pending"} · {when(r.created_at)}
        </small>
      </div>
    )),
    History: u.history.map((h) => (
      <details className="sd-line" key={h.id}>
        <summary>
          {h.action.replaceAll("_", " ")} · {h.actor}
        </summary>
        <small>{when(h.created_at)}</small>
        <p>{h.reason}</p>
        {[
          ["Before", h.before],
          ["After", h.after],
        ].map(([title, data]) => (
          <p key={String(title)}>
            <b>{String(title)} </b>
            {Object.entries(data)
              .map(([k, v]) => k + " = " + String(v))
              .join(", ") || "—"}
          </p>
        ))}
      </details>
    )),
  };
  return (
    <>
      <div className="sd-block">
        <div className="sd-between">
          <h2>{u.name}</h2>
          <State user={u} />
        </div>
        <p>
          {u.email}
          {u.user_name && " · @" + u.user_name}
          {u.phone_number && " · " + u.phone_number}
        </p>
        <small>
          Joined {when(u.joined_at)} · Last seen {when(u.last_seen_at)}
        </small>
        <div className="sd-between">
          <h3>{u.balance} tokens</h3>
          <small>Wallet {u.wallet_id}</small>
        </div>
        <small>
          Sign-in via {u.signup_method} · Two-step sign-in {u.two_factor_enabled ? "on" : "off"}
        </small>
        {u.blocked_at && <p className="sd-warn">Email blocked since {when(u.blocked_at)}</p>}
        {u.deleted_at && (
          <p className="sd-warn">
            Deleted {when(u.deleted_at)}. Scheduled wipe {when(u.wipe_after)}. Changes restart the 90-day
            period.
          </p>
        )}
        {u.limits.map((l) => (
          <p key={l.kind}>
            {l.kind.replaceAll("_", " ")} · {l.until ? "Ends " + when(l.until) : "Until lifted"}
          </p>
        ))}
        <Actions user={u} />
      </div>
      <div className="sd-block">
        <div className="sd-buttons">
          {Object.keys(rows).map((t) => (
            <button
              key={t}
              className={"aw-btn" + (t === tab ? " primary" : "")}
              aria-pressed={t === tab}
              onClick={() => set(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <div>{rows[tab].length ? rows[tab] : <p className="sd-note">No entries here yet</p>}</div>
      </div>
    </>
  );
}
