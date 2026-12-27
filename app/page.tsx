import Link from "next/link";

import { Footer } from "@/features/landing/footer";
import { HeroSection } from "@/features/landing/hero-section";
import JoinWaitlist from "@/features/landing/join-waitlist";
import ZuimiFAQ from "@/features/landing/zuimi-faq";

export default function Home() {
  return (
    <main className="cinema bg-[#090a0c] text-[#faf9f6]">
      <HeroSection />
      <section id="about" className="border-y border-white/15 px-[var(--gutter)] py-16 text-center">
        <h2 className="text-[clamp(40px,5vw,78px)] text-[#ffce8c] italic [font-family:'Bodoni_Moda',serif]">
          Made a film?
        </h2>
        <p className="mx-auto my-5 max-w-md text-lg text-white/75">
          Tell us about your story and the audience you want to reach.
        </p>
        <Link href="/creators/apply" className="inline-block rounded-full bg-white px-6 py-3 font-bold text-black">
          Apply as a filmmaker
        </Link>
      </section>
      <section id="features" className="px-[var(--gutter)] py-16">
        <h2 className="text-3xl font-bold tracking-tight">How it works</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {[
            ["Pick your film", "Explore African cinema, watch available trailers and save favourites for later."],
            ["Pay once", "Top up your wallet in naira and use Zuimi tokens to buy the films you want."],
            ["Keep watching", "Find your purchases in My Library. Resume supported films on the web or watch in the app."],
          ].map(([heading, body], index) => (
            <li key={heading} className="border-t border-white/20 pt-5">
              <h3 className="mb-2 text-xl font-bold"><span className="mr-3 text-[#ffba5b]">0{index + 1}</span>{heading}</h3>
              <p className="max-w-sm leading-7 text-white/75">{body}</p>
            </li>
          ))}
        </ol>
      </section>
      <JoinWaitlist />
      <ZuimiFAQ />
      <Footer />
    </main>
  );
}
