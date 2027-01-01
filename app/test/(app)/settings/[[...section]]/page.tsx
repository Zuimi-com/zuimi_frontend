"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { ComponentType } from "react";

import PageHead from "@/components/viewer/PageHead";
import Account from "@/components/viewer/settings/Account";
import { Blocked, Reports, Verification } from "@/components/viewer/settings/CommunitySettings";
import Friends from "@/components/viewer/settings/Friends";
import { Appearance, Interests, Newsletter } from "@/components/viewer/settings/Preferences";
import Privacy from "@/components/viewer/settings/Privacy";
import Security from "@/components/viewer/settings/Security";
import { FormError } from "@/components/viewer/ui";
import { useForm } from "@/components/viewer/useForm";
import { useViewer } from "@/components/viewer/ViewerRoot";

const SECTIONS: Record<string, [string, ComponentType]> = {
  account: ["Account", Account],
  security: ["Password and security", Security],
  privacy: ["Privacy", Privacy],
  interests: ["Interests", Interests],
  friends: ["Friends", Friends],
  appearance: ["Appearance", Appearance],
  newsletter: ["Newsletter", Newsletter],
  verification: ["Get verified", Verification],
  reports: ["Your reports", Reports],
  blocked: ["Blocked people", Blocked],
};

/** Wide screens show the menu beside a section. Phones show one or the other. */
export default function SettingsPage() {
  const chosen = useParams<{ section?: string[] }>().section?.[0];
  const { signOut } = useViewer();
  const leave = useForm(signOut);
  if (chosen && !Object.hasOwn(SECTIONS, chosen)) notFound();
  const current = chosen ?? "account";
  const [title, Section] = SECTIONS[current];
  return (
    <div className="page">
      <PageHead title="Settings" />
      <div className="two-col menu">
        <nav aria-label="Settings" className={chosen ? "only-wide" : undefined}>
          {Object.entries(SECTIONS).map(([key, [label]]) => (
            <Link
              key={key}
              href={`/test/settings/${key}`}
              aria-current={key === current ? "page" : undefined}
              className="flex min-h-12 items-center rounded-lg px-3.5 hover:bg-[var(--s2)] min-[980px]:aria-[current]:bg-[var(--s2)] min-[980px]:aria-[current]:font-semibold"
            >
              <span className="grow">{label}</span>
              <ChevronRight size={18} className="only-phone mut" aria-hidden="true" />
            </Link>
          ))}
          <Link href="/test/help" className="flex min-h-12 items-center rounded-lg px-3.5 hover:bg-[var(--s2)]">
            <span className="grow">Get help</span>
            <ChevronRight size={18} className="only-phone mut" aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="min-h-12 w-full rounded-lg px-3.5 text-left font-semibold hover:bg-[var(--s2)]"
            style={{ color: "var(--bad)" }}
            disabled={leave.busy}
            onClick={() => void leave.submit()}
          >
            {leave.busy ? "Logging out…" : "Log out"}
          </button>
          <FormError>{leave.error}</FormError>
        </nav>
        <section className={`min-w-0 max-w-[620px] ${chosen ? "" : "only-wide"}`}>
          <h2 className="h2 mb-4">{title}</h2>
          <Section />
        </section>
      </div>
    </div>
  );
}
