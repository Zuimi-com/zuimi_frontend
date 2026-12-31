"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import PageHead from "@/components/viewer/PageHead";
import { Avatar, Dialog, FormError } from "@/components/viewer/ui";
import { FormProblem, useForm } from "@/components/viewer/useForm";
import { useRecipient } from "@/components/viewer/useRecipient";
import { api } from "@/lib/viewer/api";
import { tokens } from "@/lib/viewer/format";
import { keys, useFriends, useWallet } from "@/lib/viewer/queries";
import { sanitizePurchaseInput } from "@/lib/viewer/token-purchase";
import type { Recipient } from "@/lib/viewer/types";

/** From this amount the wallet ID is typed twice, as in the app. */
const CONFIRM_FROM = 100;

type Transfer = { recipient: Recipient; amount: string; note: string };

function ConfirmDialog({ transfer, balance, onSent, onClose }: { transfer: Transfer; balance: number; onSent: (message: string) => void; onClose: () => void }) {
  const client = useQueryClient();
  const { recipient, amount, note } = transfer;
  const large = Number(amount) >= CONFIRM_FROM;
  const [again, setAgain] = useState("");
  const form = useForm(async () => {
    if (large && again.trim() !== recipient.wallet_id) {
      throw new FormProblem("That doesn’t match the wallet ID you entered before.");
    }
    const result = await api<{ transaction?: object }>("wallet/transfer", {
      method: "POST",
      body: { recipient: recipient.wallet_id, amount, ...(note && { description: note }) },
    });
    void client.invalidateQueries({ queryKey: keys.wallet });
    void client.invalidateQueries({ queryKey: keys.friends });
    onSent(
      result.transaction
        ? `${tokens(amount)} is now in ${recipient.display_name}’s wallet.`
        : `We sent ${recipient.display_name} a friend request. ${tokens(amount)} goes to them once they accept, and comes back to you if they decline.`,
    );
  });
  return (
    <Dialog title="Confirm transfer" onClose={onClose}>
      <p className="mb-3.5 flex items-center gap-2.5 font-semibold">
        <Avatar name={recipient.display_name} src={recipient.profile_picture} /> {recipient.display_name}
      </p>
      <dl className="facts mb-4">
        <div>
          <dt>Amount</dt>
          <dd>{tokens(amount)}</dd>
        </div>
        <div>
          <dt>Balance after transfer</dt>
          <dd>{tokens(balance - Number(amount))}</dd>
        </div>
      </dl>
      {!recipient.is_friend && (
        <p className="note mb-4">You aren’t friends yet, so they will get a friend request first. The tokens arrive once they accept.</p>
      )}
      <form className="stack" onSubmit={form.submit}>
        {large && (
          <label className="field">
            For {tokens(CONFIRM_FROM)} or more, enter the wallet ID again
            <input className="input" autoComplete="off" value={again} onChange={(event) => setAgain(event.target.value)} />
          </label>
        )}
        <FormError>{form.error}</FormError>
        <button className="btn lg main" disabled={form.busy}>
          {form.busy ? "Sending…" : "Confirm transfer"}
        </button>
      </form>
    </Dialog>
  );
}

export default function ShareTokensPage() {
  const friends = (useFriends().data ?? []).filter((friend) => friend.friend_wallet_id);
  const wallet = useWallet().data;
  const balance = Number(wallet?.balance ?? 0);
  const [walletId, setWalletId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [sent, setSent] = useState("");
  const { recipient, checking, error } = useRecipient(walletId);

  const form = useForm(async () => {
    if (!recipient) throw new FormProblem("Enter the wallet ID of the person you want to send to.");
    if (recipient.wallet_id === wallet?.wallet_id) throw new FormProblem("This is your own wallet ID.");
    if (!(Number(amount) > 0)) throw new FormProblem("Enter how many tokens to send.");
    if (Number(amount) > balance) throw new FormProblem(`You have ${tokens(balance)}. Enter a smaller amount or buy tokens.`);
    setTransfer({ recipient, amount, note: note.trim() });
  });

  if (sent) {
    return (
      <div className="page narrow">
        <h1 className="h1 mb-3">Done</h1>
        <p className="mb-5">{sent}</p>
        <Link className="btn lg main wide" href="/test/wallet">
          Open wallet
        </Link>
      </div>
    );
  }
  return (
    <div className="page narrow">
      <PageHead title="Share tokens" back={{ href: "/test/wallet", label: "Back to wallet" }} />
      <p className="mut">{wallet && `You have ${tokens(balance)}. `}Send to a friend, or to anyone’s wallet ID.</p>
      <form className="stack mt-5" onSubmit={form.submit}>
        {friends.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-semibold">Friends</p>
            <div className="chips">
              {friends.map((friend) => {
                const name = friend.friend_full_name || friend.friend_user_name || "Friend";
                return (
                  <button
                    key={friend.id}
                    type="button"
                    className="chip flex items-center gap-2 !pl-1.5"
                    aria-pressed={walletId === friend.friend_wallet_id}
                    onClick={() => setWalletId(friend.friend_wallet_id ?? "")}
                  >
                    <Avatar name={name} src={friend.friend_profile_picture} size={32} /> {name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <label className="field">
          Wallet ID
          <input className="input" autoComplete="off" value={walletId} onChange={(event) => setWalletId(event.target.value)} />
        </label>
        {checking && <p className="mut text-sm">Checking this wallet…</p>}
        {recipient && !checking && (
          <p className="flex items-center gap-2.5">
            <Avatar name={recipient.display_name} src={recipient.profile_picture} />
            <span>
              <b className="block">{recipient.display_name}</b>
              <span className="mut small">{recipient.is_friend ? "You’re friends" : "Not a friend yet"}</span>
            </span>
          </p>
        )}
        <label className="field">
          Amount (Ƶ)
          <input
            className="input big num"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={amount}
            onChange={(event) => setAmount(sanitizePurchaseInput(event.target.value))}
          />
        </label>
        <label className="field">
          Note (optional)
          <input className="input" maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        <FormError>{error || form.error}</FormError>
        <button className="btn lg main" disabled={form.busy || checking}>
          Review transfer
        </button>
      </form>
      {transfer && (
        <ConfirmDialog
          transfer={transfer}
          balance={balance}
          onSent={setSent}
          onClose={() => setTransfer(null)}
        />
      )}
    </div>
  );
}
