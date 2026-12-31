"use client";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { Send, Paperclip } from "lucide-react";
import toast from "react-hot-toast";
import { useSupportDesk } from "@/store/use-support-desk";
import { initials } from "@/components/admin/navigation";
import {
  useSupportCases,
  useSupportCase,
  useCloseCase,
  useReopenCase,
  useReplyToCase,
  useAssignCase,
  type CaseFilters,
  type SupportCaseDetail,
} from "@/features/dashboard/service/support/cases";
import { supportErrorText } from "@/features/dashboard/service/support/shared";
import { Badge, Desk, List, Panel, useDesk, deskPath, when } from "./desk";

const status = { open: "Needs reply", waiting: "Waiting on viewer", closed: "Closed" };
export default function Cases() {
  const { id } = useDesk(),
    { cases: f, setFilters } = useSupportDesk();
  const change = (v: CaseFilters) => setFilters("cases", v);
  const selected = id && /^\d+$/.test(id) && Number.isSafeInteger(+id) ? +id : null;
  const query = useSupportCases(f),
    detail = useSupportCase(selected);
  return (
    <Desk
      title="Case inbox"
      summary={query.data && <>{query.data.open_count} awaiting a reply across the desk</>}
    >
      <div className="sd-split">
        <List
          query={query}
          selected={!!selected}
          hint="Subject, viewer, reference or case #"
          value={f.q}
          // Someone quoting a case number may mean a closed one.
          search={(q) => {
            const [from, to] = q ? ["current", "all"] as const : ["all", "current"] as const;
            change({ q, status: (f.status || "current") === from ? to : f.status });
          }}
          page={f.page}
          onPage={(page) => change({ page })}
          empty="No cases in this view"
          filters={
            <>
              <select
                aria-label="Status"
                value={f.status || "current"}
                onChange={(e) => change({ status: e.target.value as CaseFilters["status"] })}
              >
                <option value="current">Active cases</option>
                <option value="open">Needs reply</option>
                <option value="waiting">Waiting on viewer</option>
                <option value="closed">Closed</option>
                <option value="all">All cases</option>
              </select>
              <select
                aria-label="Topic"
                value={f.topic || "all"}
                onChange={(e) => change({ topic: e.target.value as CaseFilters["topic"] })}
              >
                <option value="all">All topics</option>
                {["Payment", "Account", "Film", "Community"].map((k) => (
                  <option key={k} value={k.toLowerCase()}>
                    {k}
                  </option>
                ))}
              </select>
              <label>
                <input
                  type="checkbox"
                  checked={f.mine || false}
                  onChange={(e) => change({ mine: e.target.checked })}
                />
                Mine
              </label>
            </>
          }
        >
          {query.data?.results.map((c) => (
            <Link
              key={c.id}
              className="sd-row"
              prefetch={false}
              href={deskPath("cases", c.id)}
              scroll={false}
              aria-current={selected === c.id}
            >
              <span className="aw-avatar">{initials(c.person.name)}</span>
              <span className="sd-copy">
                <small>
                  #{c.id} · {c.topic} · {c.person.name}
                </small>
                <strong>{c.subject}</strong>
                <small title={when(c.last_message_at)}>
                  {c.assigned_to?.name || "Unassigned"} ·{" "}
                  {new Date(c.last_message_at).toLocaleString("en-GB", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Africa/Lagos",
                  })}
                </small>
              </span>
              <Badge tone={c.status}>{status[c.status]}</Badge>
            </Link>
          ))}
        </List>
        {selected && (
          <Panel key={selected} query={detail} label="Conversation">
            {detail.data && <Thread item={detail.data} />}
          </Panel>
        )}
      </div>
    </Desk>
  );
}

function Thread({ item: c }: { item: SupportCaseDetail }) {
  const { manage, admin } = useDesk();
  const [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const reply = useReplyToCase(),
    assign = useAssignCase(),
    close = useCloseCase(),
    reopen = useReopenCase();
  const busy = [reply, assign, close, reopen].some((x) => x.isPending);
  const mine = c.assigned_to?.id === admin?.id;
  const history = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight;
  }, [c.messages.length]);
  async function run(change: () => Promise<unknown>, sent = false) {
    if (busy) return;
    setError("");
    try {
      await change();
      if (sent) setMessage("");
      toast.success(sent ? "Reply sent" : "Case updated");
    } catch (err) {
      setError(supportErrorText(err));
    }
  }
  return (
    <>
      <div className="sd-block">
        <div className="sd-between">
          <small>
            #{c.id} · {c.topic}
          </small>
          <Badge tone={c.status}>{status[c.status]}</Badge>
        </div>
        <h2>{c.subject}</h2>
        <div className="sd-buttons">
          <Link href={deskPath("users", c.person.id)}>{c.person.name}</Link>
          {c.film_title && <span>{c.film_title}</span>}
          {c.payment && <Link href={deskPath("payments", c.payment)}>Payment {c.payment}</Link>}
        </div>
        <small>{c.assigned_to ? "Assigned to " + c.assigned_to.name : "Unassigned"}</small>
        {manage() && (
          <div className="sd-buttons">
            <button
              className="aw-btn"
              disabled={busy}
              onClick={() => run(() => assign.mutateAsync({ id: c.id, mine: !mine }))}
            >
              {mine ? "Release case" : c.assigned_to ? "Assign to me" : "Take case"}
            </button>
            <button
              className="aw-btn"
              disabled={busy}
              onClick={() => run(() => (c.status === "closed" ? reopen : close).mutateAsync(c.id))}
            >
              {c.status === "closed" ? "Reopen case" : "Close case"}
            </button>
          </div>
        )}
        {error && (
          <p className="sd-warn" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="sd-thread" ref={history} role="log" aria-label="Messages">
        {c.messages.map((m) => (
          <div key={m.id} className="sd-msg" data-team={m.from_support}>
            <small>
              {m.from_support ? "Support · " : ""}
              {m.author_name} · {when(m.created_at)}
            </small>
            <p>{m.body}</p>
            {m.attachment_url?.startsWith("https://") && (
              <a className="sd-buttons" href={m.attachment_url} target="_blank" rel="noreferrer">
                <Paperclip size={15} />
                {m.attachment_name || "Open attachment"}
              </a>
            )}
          </div>
        ))}
      </div>
      {manage() && c.status !== "closed" && (
        <form
          className="sd-block"
          onSubmit={(e) => {
            e.preventDefault();
            if (message.trim())
              void run(() => reply.mutateAsync({ id: c.id, message: message.trim() }), true);
          }}
        >
          <textarea
            aria-label="Reply to viewer"
            disabled={busy}
            rows={3}
            maxLength={5000}
            placeholder="Write a reply…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <div className="sd-between">
            <small>Sent as Zuimi in the app and by email</small>
            <button disabled={!message.trim() || busy} className="aw-btn primary">
              <Send size={16} />
              Send reply
            </button>
          </div>
        </form>
      )}
    </>
  );
}
