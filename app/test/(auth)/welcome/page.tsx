import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { safeNext } from "@/lib/viewer/format";

export const metadata: Metadata = { title: "Welcome" };

const STEPS = [
  ["Top up your wallet", "Pay in naira with Paystack. Your wallet is credited in Zuimi tokens (Ƶ) as soon as the payment is confirmed."],
  ["Buy a film once", "Every film shows its price before you pay. After you buy it, it stays in My Movies."],
  ["Watch and talk about it", "Pick up where you stopped, comment while you watch, or gift the film to a friend."],
];

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const target = safeNext(typeof next === "string" ? next : null);
  const query = target === "/test" ? "" : `?next=${encodeURIComponent(target)}`;
  return (
    <main className="flex flex-1 flex-col">
      <section className="hero flex-1 welcome-film">
        <div className="art">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/cinema/welcome.webp" fetchPriority="high" alt="" />
        </div>
        <div className="shade" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-[var(--pad)] py-5">
          <Link href="/"><Image src="/zuimi-logo.svg" alt="Zuimi" width={124} height={26} priority /></Link>
          <Link href={`/test/sign-in${query}`} className="btn sm glass">
            Sign in
          </Link>
        </div>
        <div className="text">
          <h1 className="display mb-4 max-w-[820px]">African stories.<br /><em>Front row seats.</em></h1>
          <p className="mb-7 max-w-[560px] text-[17px] text-[#e6e6e6]">
            Use your Zuimi account to watch films, share recommendations and access the same wallet you use in the app.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href={`/test/sign-up${query}`} className="btn lg main">
              Create account
            </Link>
            <Link href={`/test/sign-in${query}`} className="btn lg glass">
              I have an account
            </Link>
          </div>
        </div>
      </section>
      <section className="page">
        <h2 className="h2">No subscription. Pay per film.</h2>
        <div className="mt-5 grid gap-7 min-[980px]:grid-cols-3">
          {STEPS.map(([title, text]) => (
            <div key={title} className="border-t border-[var(--line2)] pt-4">
              <h3 className="h3">{title}</h3>
              <p className="mut mt-2">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
