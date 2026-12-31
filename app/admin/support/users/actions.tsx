"use client";
import { useState } from "react";
import * as api from "@/features/dashboard/service/support/users";
import { useGetMovies } from "@/features/dashboard/service/movies";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { hasAdminPermission } from "@/features/dashboard/permissions";
import { Modal, Reason, useDesk, deskPath } from "../desk";
const titles = {
  message: "Message viewer",
  limit: "Set limit",
  lift: "Lift limit",
  wallet: "Correct balance",
  film: "Give film",
  verify: "Confirm email",
  reset: "Send password reset",
  two: "Turn off two-step sign-in",
  erase: "Delete account",
  restore: "Restore account",
};
type Action = keyof typeof titles;
type User = api.SupportUserDetail;
const limits = {
  restrict: "Restrict posting",
  suspend: "Suspend and hide profile",
  shadow_ban: "Shadow ban without notification",
};

export default function Actions({ user: u }: { user: User }) {
  const { manage } = useDesk();
  const [action, set] = useState<Action | null>(null);
  const allowed: Action[] = [];
  if (manage()) {
    if (!u.deleted_at) {
      allowed.push("message", "limit");
      if (u.limits.length) allowed.push("lift");
      if (u.awaiting_activation) allowed.push("verify");
      if (u.two_factor_enabled) allowed.push("two");
      if (u.signup_method !== "google" && !u.blocked_at) allowed.push("reset");
    }
    allowed.push("wallet", "film");
  }
  if (manage("accounts")) allowed.push(u.deleted_at ? "restore" : "erase");
  if (!allowed.length) return null;
  return (
    <div className="sd-buttons">
      {allowed.map((a) => (
        <button className="aw-btn" key={a} onClick={() => set(a)}>
          {titles[a]}
        </button>
      ))}
      {action && allowed.includes(action) && (
        <Change key={action} user={u} action={action} close={() => set(null)} />
      )}
    </div>
  );
}
function Change({ user: u, action: a, close }: { user: User; action: Action; close: () => void }) {
  const { admin } = useAdminAuth(),
    { go } = useDesk();
  const catalog = hasAdminPermission(admin, "catalog");
  const films = useGetMovies(a === "film" && catalog);
  const [value, V] = useState(""),
    [reason, R] = useState(""),
    [message, M] = useState(""),
    [block, B] = useState(false);
  const [kind, K] = useState<api.LimitKind>(a === "lift" ? u.limits[0].kind : "restrict");
  const limit = api.useLimitUser(),
    lift = api.useLiftLimit(),
    wallet = api.useCorrectBalance(),
    give = api.useGiveFilm(),
    verify = api.useVerifyEmail(),
    two = api.useTurnOffTwoStep(),
    reset = api.useSendPasswordReset(),
    contact = api.useMessageUser(),
    erase = api.useDeleteUser(),
    restore = api.useRestoreUser();
  const data = { id: u.id, reason: reason.trim() };
  async function submit() {
    switch (a) {
      case "message": {
        const c = await contact.mutateAsync({ id: u.id, subject: value.trim(), message: message.trim() });
        go(deskPath("cases", c.id));
        return;
      }
      case "limit":
        return limit.mutateAsync({ ...data, kind, days: value ? Number(value) : null });
      case "lift":
        return lift.mutateAsync({ ...data, kind });
      case "wallet":
        return wallet.mutateAsync({ ...data, amount: value });
      case "film":
        return give.mutateAsync({ ...data, film: value.trim() });
      case "verify":
        return verify.mutateAsync(data);
      case "two":
        return two.mutateAsync(data);
      case "reset":
        return reset.mutateAsync(data);
      case "erase":
        return erase.mutateAsync({ ...data, confirm: value.trim(), block_email: block });
      case "restore":
        return restore.mutateAsync(data);
    }
  }
  const invalid = a === "message" ? !value.trim() || !message.trim() : data.reason.length < 10;
  const over =
    a === "wallet" && u.tokens_left_to_give !== null && Number(value) > Number(u.tokens_left_to_give);
  const mismatch =
    a === "erase" && ![u.user_name, u.email].some((v) => v && v.toLowerCase() === value.trim().toLowerCase());
  return (
    <Modal
      title={titles[a]}
      action={a === "message" ? "Send message" : "Confirm " + titles[a].toLowerCase()}
      success={a === "message" ? "Conversation started" : "Account action completed"}
      close={close}
      submit={submit}
      danger={a === "erase" || a === "two"}
      disabled={invalid || mismatch || over || (a === "wallet" && !Number(value))}
    >
      <p>
        <strong>{u.name}</strong> · {u.email}
      </p>
      {a === "message" && (
        <>
          <label>
            Subject
            <input required maxLength={160} value={value} onChange={(e) => V(e.target.value)} />
          </label>
          <label>
            Message to viewer
            <textarea required maxLength={5000} value={message} onChange={(e) => M(e.target.value)} />
          </label>
          <small>Starts a case and sends an email from Zuimi.</small>
        </>
      )}
      {(a === "limit" || a === "lift") && (
        <label>
          Limit
          <select value={kind} onChange={(e) => K(e.target.value as api.LimitKind)}>
            {Object.entries(limits)
              .filter(([k]) => a === "limit" || u.limits.some((l) => l.kind === k))
              .map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
          </select>
        </label>
      )}
      {a === "limit" && (
        <label>
          Days until lifted
          <input
            type="number"
            min={1}
            max={365}
            value={value}
            onChange={(e) => V(e.target.value)}
            placeholder="Leave empty for no expiry"
          />
        </label>
      )}
      {a === "wallet" && (
        <>
          <label>
            Token adjustment
            <input
              type="number"
              required
              step="0.01"
              value={value}
              onChange={(e) => V(e.target.value)}
              placeholder="Use a minus to deduct tokens"
            />
          </label>
          <p>
            Balance after change <b>{(Number(u.balance) + Number(value)).toFixed(2)} tokens</b>
          </p>
          {u.tokens_left_to_give !== null && (
            <small>Remaining allowance for this viewer · {u.tokens_left_to_give} tokens</small>
          )}
          {over && (
            <p role="alert" className="sd-warn">
              This amount requires a superuser.
            </p>
          )}
        </>
      )}
      {a === "film" && (
        <>
          {catalog && films.data ? (
            <label>
              Film
              <select value={value} required onChange={(e) => V(e.target.value)}>
                <option value="">Choose a film</option>
                {films.data.map((f) => (
                  <option key={f.id} value={f.id} disabled={u.films.some((o) => o.id === f.id)}>
                    {f.title}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              Film ID
              <input
                required
                value={value}
                onChange={(e) => V(e.target.value)}
                placeholder="Paste the film UUID"
              />
            </label>
          )}
          <small>Complimentary access creates no sale or producer earnings.</small>
        </>
      )}
      {a === "erase" && (
        <>
          <p className="sd-warn">
            Signs the viewer out, hides their posts and returns pending friend transfers. The account can be
            restored until it is wiped after 90 days without changes.
          </p>
          <label>
            Type the username or email to confirm
            <input required autoComplete="off" value={value} onChange={(e) => V(e.target.value)} />
          </label>
          <label className="sd-check">
            <input type="checkbox" checked={block} onChange={(e) => B(e.target.checked)} />
            Also block this email and lock all matching accounts
          </label>
        </>
      )}
      {a === "restore" && (
        <p>Restore the account and its retained data. A separate email block stays in force.</p>
      )}
      {a !== "message" && <Reason value={reason} change={R} />}
    </Modal>
  );
}
