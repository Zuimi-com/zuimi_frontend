"use client";

import { Copy, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import PageHead from "@/components/viewer/PageHead";
import { copyText } from "@/components/viewer/share";
import { Dialog, Loaded } from "@/components/viewer/ui";
import { dateTime, naira, timeAgo, tokens } from "@/lib/viewer/format";
import { usePendingTransfers, useTransactions, useWallet } from "@/lib/viewer/queries";
import { TOKEN_PRICE_NAIRA } from "@/lib/viewer/token-purchase";
import type { PendingTransfer, Transaction, Wallet } from "@/lib/viewer/types";

const FILTERS = { all: "All", in: "Money in", out: "Money out" } as const;
const PAGE = 30;

function kindOf(item: Transaction) {
  if (item.transaction_type === "transfer") return item.direction === "in" ? "Tokens received" : "Tokens sent";
  return item.direction === "in" ? "Top up" : "Film";
}

function Balance({ wallet }: { wallet: Wallet }) {
  const [hidden, setHidden] = useState(false);
  return (
    <div className="balance">
      <div className="flex items-center justify-between">
        <span className="font-semibold">Available balance</span>
        <button
          type="button"
          className="-my-2.5 -mr-2.5 grid h-11 w-11 place-items-center"
          aria-label={hidden ? "Show balance" : "Hide balance"}
          onClick={() => setHidden(!hidden)}
        >
          {hidden ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
      <p className="num mt-2.5 text-[40px] font-bold leading-tight tracking-[-.03em]">{hidden ? "••••••" : tokens(wallet.balance)}</p>
      <p className="num">{hidden ? "••••" : naira(Number(wallet.balance) * TOKEN_PRICE_NAIRA)}</p>
      <button
        type="button"
        className="mt-3.5 flex min-h-11 items-center gap-2 text-sm"
        onClick={() => void copyText(wallet.wallet_id, "Wallet ID copied")}
      >
        <span className="break text-left">Wallet ID {wallet.wallet_id}</span> <Copy size={16} aria-label="Copy" />
      </button>
    </div>
  );
}

function Pending() {
  const { incoming = [], outgoing = [] } = usePendingTransfers().data ?? {};
  const row = (item: PendingTransfer, text: string) => (
    <li key={item.id} className="row">
      <span className="grow">
        <b className="break block">{text}</b>
        <span className="mut small">{timeAgo(item.created_at)}</span>
      </span>
      <span className="num font-semibold">{tokens(item.amount)}</span>
    </li>
  );
  if (!incoming.length && !outgoing.length) return null;
  return (
    <section className="mt-8">
      <h2 className="h3">Waiting on a friend request</h2>
      {outgoing.length > 0 && (
        <p className="mut mt-1">What you sent arrives once they accept your friend request. If they decline, you get it back.</p>
      )}
      <ul>
        {outgoing.map((item) => row(item, `To wallet ${item.recipient_wallet_id}`))}
        {incoming.map((item) => row(item, `From wallet ${item.sender_wallet_id}`))}
      </ul>
      {incoming.length > 0 && (
        <Link className="link" href="/test/settings/friends">
          Answer friend requests
        </Link>
      )}
    </section>
  );
}

function Transactions({ items }: { items: Transaction[] }) {
  const [filter, setFilter] = useState<keyof typeof FILTERS>("all");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<Transaction | null>(null);
  const matching = filter === "all" ? items : items.filter((item) => item.direction === filter);
  const signed = (item: Transaction) => `${item.direction === "in" ? "+" : "−"}${tokens(item.amount)}`;
  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="h2 flex-[1_1_180px]">Transactions</h2>
        <div className="chips" role="group" aria-label="Filter transactions">
          {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((key) => (
            <button
              key={key}
              type="button"
              className="chip"
              aria-pressed={filter === key}
              onClick={() => {
                setFilter(key);
                setShown(PAGE);
              }}
            >
              {FILTERS[key]}
            </button>
          ))}
        </div>
      </div>
      {matching.slice(0, shown).map((item) => (
        <button key={item.transaction_id} type="button" className="row" onClick={() => setOpen(item)}>
          <span className="grow">
            <b className="block">{kindOf(item)}</b>
            <span className="mut small break">{[item.description, timeAgo(item.created_at)].filter(Boolean).join(" · ")}</span>
          </span>
          <span className="num whitespace-nowrap font-semibold" style={item.direction === "in" ? { color: "var(--good)" } : undefined}>
            {signed(item)}
          </span>
        </button>
      ))}
      {!matching.length && <p className="mut py-4">Nothing here yet.</p>}
      {matching.length > shown && (
        <button type="button" className="btn sm mt-4" onClick={() => setShown(shown + PAGE)}>
          Show more
        </button>
      )}
      {open && (
        <Dialog title={kindOf(open)} onClose={() => setOpen(null)}>
          <dl className="facts">
            {(
              [
                ["Amount", signed(open)],
                ["Details", open.description],
                ["Date", dateTime(open.created_at)],
                ["Reference", open.transaction_id],
              ] as const
            ).map(
              ([label, value]) =>
                value && (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ),
            )}
          </dl>
        </Dialog>
      )}
    </section>
  );
}

export default function WalletPage() {
  const wallet = useWallet();
  const transactions = useTransactions();
  return (
    <div className="page">
      <PageHead title="Wallet" />
      <div className="two-col wallet">
        <div>
          <Loaded query={wallet}>{(data) => <Balance wallet={data} />}</Loaded>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Link className="btn main" href="/test/wallet/buy">
              Buy tokens
            </Link>
            <Link className="btn" href="/test/wallet/share">
              Share tokens
            </Link>
          </div>
          <Link className="link mt-3" href="/test/help/new">
            A payment is missing? Get help
          </Link>
          <Pending />
        </div>
        <Loaded query={transactions}>{(items) => <Transactions items={items} />}</Loaded>
      </div>
    </div>
  );
}
