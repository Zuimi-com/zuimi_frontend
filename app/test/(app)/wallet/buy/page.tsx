"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import PageHead from "@/components/viewer/PageHead";
import { copyText } from "@/components/viewer/share";
import { Dialog, FormError } from "@/components/viewer/ui";
import { FormProblem, useForm } from "@/components/viewer/useForm";
import { naira, tokens } from "@/lib/viewer/format";
import { rememberFilm, startPayment } from "@/lib/viewer/payments";
import { useFilms } from "@/lib/viewer/queries";
import { getPurchaseAmounts, PurchaseEntry, sanitizePurchaseInput, TOKEN_PRICE_NAIRA } from "@/lib/viewer/token-purchase";

function BuyTokens() {
  const params = useSearchParams();
  const needed = sanitizePurchaseInput(params.get("tokens") ?? "");
  const filmId = params.get("film");
  const film = useFilms().data?.find((item) => item.id === filmId);
  const [entry, setEntry] = useState<PurchaseEntry>({ unit: "tokens", value: needed });
  const [link, setLink] = useState("");
  const { amountNaira, amountText, tokensText } = getPurchaseAmounts(entry);

  const check = () => {
    if (amountNaira <= 0) throw new FormProblem("Enter how much you want to buy.");
  };
  const pay = useForm(async () => {
    check();
    const payment = await startPayment(amountText, `${window.location.origin}/test/wallet/return`);
    rememberFilm(filmId);
    window.location.assign(payment.authorization_url);
  });
  const ask = useForm(async () => {
    check();
    setLink((await startPayment(amountText)).authorization_url);
  });
  const busy = pay.busy || ask.busy;
  const other = (unit: PurchaseEntry["unit"], converted: string) =>
    entry.unit === unit ? entry.value : amountNaira > 0 ? converted : "";

  return (
    <div className="page narrow">
      <PageHead title="Buy tokens" back={{ href: "/test/wallet", label: "Back to wallet" }} />
      <p className="mut">1 Zuimi token costs {naira(TOKEN_PRICE_NAIRA)}. Type in either box and the other follows.</p>
      {film && Number(needed) > 0 && (
        <p className="note mt-4">
          You need {tokens(needed)} more for {film.title}. We’ve filled it in for you.
        </p>
      )}
      <form className="stack mt-5" onSubmit={pay.submit}>
        <label className="field">
          Amount in naira (₦)
          <input
            className="input big num"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={other("naira", amountText)}
            onChange={(event) => setEntry({ unit: "naira", value: sanitizePurchaseInput(event.target.value) })}
          />
        </label>
        <label className="field">
          Zuimi tokens (Ƶ)
          <input
            className="input big num"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={other("tokens", tokensText)}
            onChange={(event) => setEntry({ unit: "tokens", value: sanitizePurchaseInput(event.target.value) })}
          />
        </label>
        <FormError>{pay.error || ask.error}</FormError>
        <button className="btn lg main" disabled={busy}>
          {pay.busy ? "Opening Paystack…" : "Continue to Paystack"}
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => void ask.submit()}>
          {ask.busy ? "Making a link…" : "Ask someone to pay for me"}
        </button>
      </form>
      {link && (
        <Dialog title="Ask someone to pay" onClose={() => setLink("")}>
          <p className="mut mb-3.5">
            Anyone with this link can pay {naira(amountNaira)}. {tokens(tokensText)} will go into your wallet.
          </p>
          <p className="note break text-sm">{link}</p>
          <button type="button" className="btn main wide mt-4" onClick={() => void copyText(link, "Link copied")}>
            Copy link
          </button>
        </Dialog>
      )}
    </div>
  );
}

export default function BuyTokensPage() {
  return (
    <Suspense>
      <BuyTokens />
    </Suspense>
  );
}
