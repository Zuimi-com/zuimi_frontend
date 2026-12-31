"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { api } from "@/lib/viewer/api";
import { tokens } from "@/lib/viewer/format";
import { keys, useFriends, useWallet } from "@/lib/viewer/queries";
import type { Film } from "@/lib/viewer/types";

import { Avatar, Dialog, FormError } from "../ui";
import { FormProblem, useForm } from "../useForm";
import { useRecipient } from "../useRecipient";

export default function GiftDialog({ film, onClose }: { film: Film; onClose: () => void }) {
  const client = useQueryClient();
  const friends = (useFriends().data ?? []).filter((friend) => friend.friend_wallet_id);
  const wallet = useWallet().data;
  const [walletId, setWalletId] = useState("");
  const [sentMessage, setSentMessage] = useState("");
  const { recipient, checking, error } = useRecipient(walletId);
  const missing = wallet ? Number(film.price) - Number(wallet.balance) : 0;

  const form = useForm(async () => {
    if (!recipient) throw new FormProblem("Enter the wallet ID of the person you want to gift this film to.");
    const result = await api<{ message: string }>("movies/gift-movie", {
      method: "POST",
      body: { movie: film.id, recipient_user_id: recipient.user_id, expected_price: film.price },
    });
    void client.invalidateQueries({ queryKey: keys.wallet });
    setSentMessage(
      /already owns/i.test(result.message)
        ? `${recipient.display_name} already has ${film.title}. You were not charged.`
        : `${film.title} is now in ${recipient.display_name}’s My Movies.`,
    );
  });

  if (sentMessage) {
    return (
      <Dialog title="Gift" onClose={onClose}>
        <p className="mb-5">{sentMessage}</p>
        <button type="button" className="btn lg main wide" onClick={onClose}>
          Done
        </button>
      </Dialog>
    );
  }
  return (
    <Dialog title="Gift this film" onClose={onClose}>
      <form className="grid gap-4" onSubmit={form.submit}>
        <p className="mut">
          {film.title} for {tokens(film.price)}. It goes straight into their My Movies.
        </p>
        {friends.length > 0 && (
          <div className="chips" role="group" aria-label="Friends">
            {friends.map((friend) => (
              <button
                key={friend.id}
                type="button"
                className="chip"
                aria-pressed={walletId === friend.friend_wallet_id}
                onClick={() => setWalletId(friend.friend_wallet_id ?? "")}
              >
                {friend.friend_full_name || friend.friend_user_name}
              </button>
            ))}
          </div>
        )}
        <label className="field">
          Recipient wallet ID
          <input className="input" autoComplete="off" value={walletId} onChange={(event) => setWalletId(event.target.value)} />
        </label>
        {checking && <p className="mut text-sm">Checking this wallet…</p>}
        {recipient && !checking && (
          <p className="flex items-center gap-2.5 font-semibold">
            <Avatar name={recipient.display_name} src={recipient.profile_picture} /> {recipient.display_name}
          </p>
        )}
        <FormError>{error || form.error}</FormError>
        {missing > 0 ? (
          <Link className="btn lg main" href={`/test/wallet/buy?tokens=${missing.toFixed(2)}&film=${film.id}`}>
            Buy {tokens(missing.toFixed(2))} to send it
          </Link>
        ) : (
          <button className="btn lg main" disabled={form.busy || checking || !recipient}>
            {form.busy ? "Sending…" : `Send for ${tokens(film.price)}`}
          </button>
        )}
      </form>
    </Dialog>
  );
}
