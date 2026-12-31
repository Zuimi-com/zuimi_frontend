import Image from "next/image";
import Link from "next/link";
import { ReactNode } from "react";

export default function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid flex-1 min-[980px]:grid-cols-2">
      <div className="art only-wide">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/image1.jpg" alt="" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent to-50%" />
        <p className="absolute inset-x-10 bottom-9 text-[30px] font-bold leading-[1.15] tracking-[-.02em] text-white">
          Welcome to the home of African cinema
        </p>
      </div>
      <div className="flex flex-col items-center justify-center px-[var(--pad)] pb-12 pt-8">
        <div className="w-full max-w-[420px]">
          <Link href="/test/welcome" aria-label="Zuimi" className="mb-5 inline-flex min-h-11 items-center">
            <Image src="/zuimi-logo.svg" alt="Zuimi" width={124} height={26} priority />
          </Link>
          <h1 className="h1 mb-6">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}
