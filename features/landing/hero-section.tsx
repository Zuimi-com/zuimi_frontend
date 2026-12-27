"use client";

import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import "./premiere.css";

// Promotional artwork only. The signed-in catalogue comes from the films API.
const prints = [
  ["soft", "Soft Places", "Romance", "#55201e"],
  ["tide", "Low Tide", "Drama", "#193d42"],
  ["aso", "Aso Ebi", "Comedy", "#4b253c"],
  ["round", "Last Round", "Thriller", "#452a10"],
  ["ife", "Ife", "Drama", "#263518"],
  ["night", "Night Bus", "Thriller", "#1b283c"],
];

export function HeroSection() {
  const [index, select] = useState(0);
  const [, title, genre, colour] = prints[index];
  const count = prints.length;
  const move = (delta: number) => select((current) => (current + delta + count) % count);

  return (
    <section className="premiere cinema" aria-label="Welcome to Zuimi">
      <nav aria-label="Cinema">
        <Image src="/zuimi-logo.svg" alt="Zuimi" width={124} height={28} priority />
        <a href="#features" className="hidden md:block">How it works</a>
        <Link href="/creators/apply">For filmmakers</Link>
        <Link href="/test" className="pill">Enter cinema</Link>
      </nav>
      <div className="glow" style={{ backgroundColor: colour }} />
      <div className="invitation">
        <h1>African stories.<br /><em>Front row seats.</em></h1>
        <p>From the streets of Lagos to a palace at dawn. Choose a film, pay once and come back to it anytime.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/test" className="pill gold"><Play size={16} fill="currentColor" />Explore films</Link>
          <a href="#contact" className="pill outline-pill">Join the waitlist</a>
        </div>
      </div>
      <div
        className="exhibit"
        role="group"
        aria-label="Concept posters"
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") move(-1);
          if (event.key === "ArrowRight") move(1);
        }}
      >
        <div className="fan">
          {prints.map(([id, name], i) => {
            const offset = (i - index + count + 3) % count - 3;
            return (
              <button
                type="button"
                key={id}
                aria-label={`Select ${name}`}
                aria-pressed={offset === 0}
                inert={Math.abs(offset) > 1}
                onClick={() => offset === 0 ? move(1) : select(i)}
                style={{
                  zIndex: 4 - Math.abs(offset),
                  transform: offset ? `translateX(${offset * 32}%) rotate(${offset * 13}deg) scale(.92)` : "translateY(-2%)",
                }}
              >
                <Image src={`/cinema/posters/print-${id}.webp`} alt="" fill unoptimized priority={i === 0} />
              </button>
            );
          })}
        </div>
        <div className="caption">
          <button type="button" aria-label="Previous poster" onClick={() => move(-1)}><ChevronLeft /></button>
          <span aria-live="polite">{title} <span className="text-white/65">· {genre}</span></span>
          <button type="button" aria-label="Next poster" onClick={() => move(1)}><ChevronRight /></button>
        </div>
      </div>
    </section>
  );
}
