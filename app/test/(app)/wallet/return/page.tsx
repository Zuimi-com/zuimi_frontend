"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { FormError, Loading } from "@/components/viewer/ui";
import { errorText } from "@/lib/viewer/api";
import { tokens } from "@/lib/viewer/format";
import { confirmPayment, rememberedFilm, rememberFilm } from "@/lib/viewer/payments";
import { keys, useWallet } from "@/lib/viewer/queries";

/** Where Paystack sends people back. The address is only a hint; the backend confirms the payment. */
function PaymentReturn() {
  const params = useSearchParams();
  const reference = params.get("reference") || params.get("trxref") || "";
  const client = useQueryClient();
  const wallet = useWallet().data;
  const [filmId, setFilmId] = useState<string | null>(null);
  const payment = useQuery({
    queryKey: ["payment", reference],
    enabled: Boolean(reference),
    queryFn: () => confirmPayment(reference),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const credited = payment.data?.fulfilled === true;

  useEffect(() => setFilmId(rememberedFilm()), []);
  useEffect(() => {
    if (credited) void client.invalidateQueries({ queryKey: keys.wallet });
  }, [credited, client]);

  if (payment.isFetching) {
    return (
      <>
        <h1 className="h1">Confirming your payment</h1>
        <Loading label="This usually takes a few seconds…" />
      </>
    );
  }
  if (credited && payment.data) {
    return (
      <>
        <h1 className="h1 mb-4">Payment confirmed</h1>
        <dl className="facts mb-5">
          <div>
            <dt>Added to your wallet</dt>
            <dd>{tokens(payment.data.tokens)}</dd>
          </div>
          {wallet && (
            <div>
              <dt>Balance</dt>
              <dd>{tokens(wallet.balance)}</dd>
            </div>
          )}
        </dl>
        <Link
          className="btn lg main wide"
          href={filmId ? `/test/films/${filmId}?buy=1` : "/test/wallet"}
          onClick={() => rememberFilm(null)}
        >
          {filmId ? "Continue to the film" : "Open wallet"}
        </Link>
      </>
    );
  }
  const failed = payment.data?.status === "FAILED";
  return (
    <>
      <h1 className="h1 mb-3">{failed ? "Payment not completed" : "Payment not confirmed yet"}</h1>
      <p className="mb-5">
        {failed
          ? "Your wallet was not credited. Check your wallet before you pay again."
          : reference
            ? "Paystack hasn’t confirmed this payment yet. Check again in a moment, and don’t pay twice."
            : "We couldn’t tell which payment this was. Your wallet shows what you have received."}
      </p>
      <FormError>{payment.error && errorText(payment.error)}</FormError>
      <div className="mt-3 grid gap-2.5">
        {reference && !failed && (
          <button type="button" className="btn lg main" onClick={() => void payment.refetch()}>
            Check again
          </button>
        )}
        <Link className="btn" href="/test/wallet">
          Open wallet
        </Link>
        <Link className="btn" href={reference ? `/test/help/new?payment=${encodeURIComponent(reference)}` : "/test/help/new"}>
          Get help with this payment
        </Link>
      </div>
    </>
  );
}

export default function PaymentReturnPage() {
  return (
    <div className="page narrow">
      <Suspense>
        <PaymentReturn />
      </Suspense>
    </div>
  );
}
