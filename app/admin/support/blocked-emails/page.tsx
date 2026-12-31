"use client";
import { useState } from "react";
import {
  useBlockedEmails,
  useBlockEmail,
  useUnblockEmail,
  type BlockedEmail,
} from "@/features/dashboard/service/support/blocked-emails";
import { Desk, List, Modal, Reason, when } from "../desk";

export default function Blocked() {
  const [page, P] = useState(1),
    [q, Q] = useState("");
  const query = useBlockedEmails({ page, q });
  const [selection, set] = useState<BlockedEmail | "new" | null>(null);
  return (
    <Desk
      title="Blocked emails"
      summary="An email block applies to existing accounts and new sign-ups."
      actions={
        <button className="aw-btn primary" onClick={() => set("new")}>
          Block email
        </button>
      }
    >
      <List
        query={query}
        value={q}
        hint="Search email addresses"
        search={(v) => {
          Q(v);
          P(1);
        }}
        page={page}
        onPage={P}
        empty="No blocked addresses in this view"
      >
        {query.data?.results.map((row) => (
          <div key={row.id} className="sd-row">
            <div className="sd-copy">
              <strong title={row.email}>{row.email}</strong>
              <small>
                {row.blocked_by} · {when(row.created_at)}
              </small>
              <p style={{ whiteSpace: "normal" }}>{row.reason}</p>
            </div>
            <button className="aw-btn" onClick={() => set(row)}>
              Unblock
            </button>
          </div>
        ))}
      </List>
      {selection && (
        <BlockDialog
          row={selection}
          close={() => set(null)}
          reset={() => {
            P(1);
            Q("");
          }}
        />
      )}
    </Desk>
  );
}

function BlockDialog({
  row,
  close,
  reset,
}: {
  row: BlockedEmail | "new";
  close: () => void;
  reset: () => void;
}) {
  const block = useBlockEmail(),
    unblock = useUnblockEmail();
  const [email, E] = useState(""),
    [reason, R] = useState("");
  if (row !== "new")
    return (
      <Modal
        title="Unblock email"
        action="Confirm unblock"
        close={close}
        success="Email unblocked"
        submit={async () => {
          await unblock.mutateAsync(row.id);
          reset();
        }}
      >
        <p>
          Allow <b>{row.email}</b> to register again and unlock matching accounts. Deleted accounts still need
          to be restored separately.
        </p>
      </Modal>
    );
  return (
    <Modal
      title="Block email"
      action="Block and sign out"
      danger
      close={close}
      success="Email blocked"
      disabled={reason.trim().length < 10 || !email.trim()}
      submit={async () => {
        await block.mutateAsync({ email: email.trim(), reason: reason.trim() });
        reset();
      }}
    >
      <label>
        Email address
        <input type="email" required value={email} onChange={(e) => E(e.target.value)} />
      </label>
      <p className="sd-warn">
        All matching accounts will be signed out, locked and notified. This includes equivalent Gmail
        addresses. Purchases are retained.
      </p>
      <Reason value={reason} change={R} />
    </Modal>
  );
}
