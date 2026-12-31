"use client";
import Link from "next/link";
import { useState } from "react";
import { useSupportDesk } from "@/store/use-support-desk";
import {
  useCheckPayment,
  useResolvePayment,
  useSupportPayment,
  useSupportPayments,
  type SupportPaymentDetail,
  type PaymentFilters,
  type PaymentOutcome,
} from "@/features/dashboard/service/support/payments";
import { Badge, Desk, List, Panel, Modal, Reason, deskPath, useDesk, when, money } from "../desk";
const states = {
  attention: "Needs attention",
  all: "All payments",
  paid_not_credited: "Paid, not credited",
  not_confirmed: "Unconfirmed",
  credited: "Credited",
  goodwill: "Goodwill",
  recovered: "Recovered",
  declined: "Declined",
};
const actions = {
  check: "Check with Paystack",
  credit: "Credit payment",
  goodwill: "Cover at Zuimi’s cost",
  ask: "Ask viewer",
  decline: "Decline claim",
};
type Choice = PaymentOutcome | "check";
export default function Payments() {
  const { id } = useDesk();
  const { payments: f, setFilters } = useSupportDesk();
  const change = (v: PaymentFilters) => setFilters("payments", v);
  const query = useSupportPayments(f),
    detail = useSupportPayment(id);
  return (
    <Desk title="Payment review" summary="Compare the checkout record with Paystack before settling a claim.">
      <div className="sd-split">
        <List
          query={query}
          selected={!!id}
          hint="Reference, Paystack ID, email or name"
          value={f.q}
          search={(q) => change({ q, state: q ? "all" : undefined })}
          page={f.page}
          onPage={(page) => change({ page })}
          empty="No payments in this view"
          filters={
            <select
              aria-label="Payment state"
              value={f.state || "attention"}
              onChange={(e) => change({ state: e.target.value as PaymentFilters["state"] })}
            >
              {Object.entries(states).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          }
        >
          {query.data?.results.map((p) => (
            <Link
              key={p.reference}
              href={deskPath("payments", p.reference)}
              className="sd-row"
              aria-current={id === p.reference}
              prefetch={false}
              scroll={false}
            >
              <span className="sd-copy">
                <strong>
                  {money(p.amount)} · {p.person?.name || "Former viewer"}
                </strong>
                <small>{p.reference}</small>
                <small>
                  {when(p.created_at)}
                  {p.asked_about && " · Active case"}
                </small>
              </span>
              <Badge tone={p.fulfilled_at ? "good" : p.state === "paid_not_credited" ? "open" : ""}>
                {states[p.state]}
              </Badge>
            </Link>
          ))}
        </List>
        {id && (
          <Panel key={id} query={detail} label="Payment details">
            {detail.data && <Payment payment={detail.data} />}
          </Panel>
        )}
      </div>
    </Desk>
  );
}
function Payment({ payment: p }: { payment: SupportPaymentDetail }) {
  const { manage } = useDesk();
  const [choice, set] = useState<Choice | null>(null);
  const answer = p.paystack;
  const choices: Choice[] = [...p.options];
  if (!p.fulfilled_at && p.person && p.options.length) choices.unshift("check");
  return (
    <>
      <div className="sd-block">
        <div className="sd-between">
          <h2>{money(p.amount)}</h2>
          <Badge tone={p.fulfilled_at ? "good" : "open"}>{states[p.state]}</Badge>
        </div>
        <strong>{p.reference}</strong>
        {p.person && <Link href={deskPath("users", p.person.id)}>{p.person.name}</Link>}
        <p>
          {p.email} · {p.status}
        </p>
        <small>Started {when(p.created_at)}</small>
        <h3>
          {p.fulfilled_at ? p.fulfilled_tokens + " tokens credited" : p.tokens_due + " tokens at checkout"}
        </h3>
        {p.fulfilled_at && <small>{when(p.fulfilled_at)}</small>}
      </div>
      <div className="sd-block">
        <h3>Paystack verification</h3>
        {answer ? (
          <>
            <div className="sd-between">
              <span>
                {answer.amount === null
                  ? "Amount unavailable"
                  : answer.currency === "NGN"
                    ? money(answer.amount)
                    : (answer.currency || "") + " " + answer.amount / 100}
              </span>
              <strong>{answer.status || "Unknown status"}</strong>
            </div>
            <span>
              {answer.email || "Email unavailable"} · {answer.channel || "Channel unavailable"}
            </span>
            <small>
              {answer.gateway_response} · Paid {when(answer.paid_at)}
            </small>
            {answer.problem && <p className="sd-warn">{answer.problem}</p>}
          </>
        ) : (
          <p>No verification on record.</p>
        )}
        {manage() && (
          <>
            <div className="sd-buttons">
              {choices.map((c) => (
                <button
                  key={c}
                  className={"aw-btn" + (c === "check" ? " primary" : "")}
                  disabled={c === "goodwill" && p.goodwill_needs_superuser}
                  onClick={() => set(c)}
                >
                  {actions[c]}
                </button>
              ))}
            </div>
            {p.goodwill_needs_superuser && choices.includes("goodwill") && (
              <small>Only a superuser can cover this amount.</small>
            )}
            {choice && choices.includes(choice) && <Decision p={p} choice={choice} close={() => set(null)} />}
          </>
        )}
      </div>
      <div className="sd-block">
        <h3>Linked cases · {p.cases.length}</h3>
        {p.cases.map((c) => (
          <Link key={c.id} href={deskPath("cases", c.id)}>
            #{c.id} · {c.subject} · {c.status}
          </Link>
        ))}
      </div>
      <div className="sd-block">
        <h3>Resolution history</h3>
        {!p.resolutions.length && <small>No decisions yet</small>}
        {p.resolutions.map((r, i) => (
          <div key={i} className="sd-line">
            <b>
              {r.kind} · {r.actor}
            </b>
            {r.reason}
            <small>
              {when(r.created_at)} · {r.tokens || 0} tokens · Cost {money(r.cost)}
            </small>
            {r.recovered_at && <small>Recovered {when(r.recovered_at)}</small>}
          </div>
        ))}
      </div>
    </>
  );
}

const warnings = {
  check: "If the payment matches, this check credits the wallet immediately.",
  credit: "Credit tokens based on the amount Paystack actually received. This may differ from checkout.",
  goodwill:
    "Zuimi will cover the missing funds. If the payment arrives later, tokens will not be issued a second time.",
  decline: "A later confirmed payment can still credit the viewer.",
  ask: "This message will reach the viewer in their case and by email.",
};
function Decision({ p, choice: c, close }: { p: SupportPaymentDetail; choice: Choice; close: () => void }) {
  const check = useCheckPayment(),
    resolve = useResolvePayment();
  const [reason, R] = useState(""),
    [message, M] = useState("");
  const needsReason = c !== "ask" && c !== "check",
    reference = p.reference;
  const [reviewed] = useState(() =>
    JSON.stringify([p.state, p.amount, p.paystack, p.options, p.fulfilled_at]),
  );
  const stale = reviewed !== JSON.stringify([p.state, p.amount, p.paystack, p.options, p.fulfilled_at]);
  async function submit() {
    if (c === "check") {
      const checked = await check.mutateAsync(reference);
      if (checked.fulfilled_at) return;
      return checked.found_at_paystack
        ? "Not credited. Compare Paystack’s answer with our record."
        : "Paystack has no record of this payment.";
    }
    if (c === "ask") return resolve.mutateAsync({ reference, outcome: c, message: message.trim() });
    return resolve.mutateAsync({
      reference,
      outcome: c,
      reason: reason.trim(),
      message: message.trim() || undefined,
    });
  }
  return (
    <Modal
      title={actions[c]}
      close={close}
      action={c === "ask" ? "Send message" : "Confirm"}
      submit={submit}
      success={
        c === "check"
          ? "Paystack confirmed the payment. The tokens were credited."
          : c === "ask"
            ? "Message sent"
            : "Decision recorded"
      }
      disabled={
        stale ||
        (c === "goodwill" && p.goodwill_needs_superuser) ||
        (needsReason && reason.trim().length < 10) ||
        (c === "ask" && !message.trim())
      }
    >
      <p>
        <strong>{money(p.amount)}</strong> · {reference} · {p.email}
      </p>
      <p className="sd-warn">
        {stale ? "The payment changed. Close this dialog and review the latest details." : warnings[c]}
      </p>
      {needsReason && <Reason value={reason} change={R} />}
      {c !== "check" && p.options.includes("ask") && (
        <label>
          Message to viewer{c !== "ask" && " (optional)"}
          <textarea
            maxLength={5000}
            required={c === "ask"}
            value={message}
            onChange={(e) => M(e.target.value)}
          />
        </label>
      )}
    </Modal>
  );
}
