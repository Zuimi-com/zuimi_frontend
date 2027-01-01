"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { api } from "@/lib/viewer/api";
import { filmArt, filmLength, tokens } from "@/lib/viewer/format";
import { insights } from "@/lib/viewer/insights";
import { FilmPurchase, trackFilmPurchase } from "@/lib/viewer/insights/recorder";
import { keys, useWallet } from "@/lib/viewer/queries";
import type { Film } from "@/lib/viewer/types";

import { Art, Dialog, FormError, Loaded } from "../ui";
import { useForm } from "../useForm";

export default function BuyDialog({ film, onClose }: { film: Film; onClose: () => void }) {
  const client = useQueryClient();
  const wallet = useWallet();
  const [bought, setBought] = useState(false);
  const purchase = useRef<FilmPurchase | null>(null);
  useEffect(() => {
    const opened = trackFilmPurchase(insights(), film.id);
    purchase.current = opened;
    return opened.end;
  }, [film.id]);
  const balance = wallet.data?.balance;
  useEffect(() => {
    if (balance !== undefined) purchase.current?.shortOfTokens(Number(balance) < Number(film.price));
  }, [balance, film.price]);
  const form = useForm(async () => {
    try {
      await api("movies/buy-movie", { method: "POST", body: { movie: film.id } });
    } catch (error) {
      purchase.current?.result("failed");
      throw error;
    }
    purchase.current?.result("bought");
    purchase.current?.end();
    setBought(true);
    void client.invalidateQueries({ queryKey: keys.owned });
    void client.invalidateQueries({ queryKey: keys.wallet });
  });

  if (bought) {
    return (
      <Dialog title="It’s yours" onClose={onClose}>
        <p className="mb-5">{film.title} is now in My Movies, here and in the Zuimi app.</p>
        <div className="grid gap-2.5">
          {film.watchable_on_web && (
            <Link className="btn lg main" href={`/test/watch/${film.id}`}>
              Watch now
            </Link>
          )}
          <button type="button" className="btn" onClick={onClose}>
            {film.watchable_on_web ? "Watch later" : "Done"}
          </button>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog title={Number(film.price) > 0 ? "Buy this film" : "Get this film"} onClose={onClose}>
      <div className="flex items-center gap-3.5">
        <Art src={filmArt(film)} className="h-[72px] w-32 flex-none rounded-lg" />
        <div className="grow">
          <p className="break text-[17px] font-bold">{film.title}</p>
          <p className="mut text-sm">{[filmLength(film.duration), film.language].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      {!film.watchable_on_web && (
        <p className="note mt-4">
          This film can’t play on the website yet. You can buy it now and watch it in the Zuimi app on your phone.
        </p>
      )}
      <Loaded query={wallet}>
        {({ balance }) => {
          const left = Number(balance) - Number(film.price);
          const enough = left >= 0;
          return (
            <>
              <dl className="facts my-4">
                <div>
                  <dt>Price</dt>
                  <dd>{tokens(film.price)}</dd>
                </div>
                <div>
                  <dt>Available balance</dt>
                  <dd>{tokens(balance)}</dd>
                </div>
                <div>
                  <dt>{enough ? "Balance after" : "You need"}</dt>
                  <dd style={enough ? undefined : { color: "var(--bad)" }}>
                    {enough ? tokens(left) : `${tokens(-left)} more`}
                  </dd>
                </div>
              </dl>
              <FormError>{form.error}</FormError>
              {enough ? (
                <button type="button" className="btn lg main wide mt-2" disabled={form.busy} onClick={() => void form.submit()}>
                  {form.busy ? "Paying…" : "Confirm payment"}
                </button>
              ) : (
                <Link className="btn lg main wide mt-2" href={`/test/wallet/buy?tokens=${(-left).toFixed(2)}&film=${film.id}`}>
                  Buy tokens
                </Link>
              )}
            </>
          );
        }}
      </Loaded>
    </Dialog>
  );
}
