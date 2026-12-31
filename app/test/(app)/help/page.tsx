"use client";

import Link from "next/link";

import PageHead from "@/components/viewer/PageHead";
import { Loaded, More } from "@/components/viewer/ui";
import { timeAgo } from "@/lib/viewer/format";
import { HELP_STATUS, useHelpCases } from "@/lib/viewer/support";

export default function HelpPage() {
  const cases = useHelpCases();
  return (
    <div className="page read">
      <PageHead title="Get help" />
      <p className="mut mb-4">Tell us what went wrong. We reply here and by email.</p>
      <Link className="btn main mb-6" href="/test/help/new">
        Write to support
      </Link>
      <Loaded query={cases}>
        {() => (
          <>
            {cases.items.length > 0 && <h2 className="h3">Your messages</h2>}
            {cases.items.map((item) => (
              <Link key={item.id} className="row" href={`/test/help/${item.id}`}>
                <span className="grow">
                  <b className="break block">{item.subject}</b>
                  <span className="mut small">
                    Case {item.id} · {timeAgo(item.last_message_at)}
                  </span>
                </span>
                <span
                  className={`text-right text-sm font-semibold ${item.status === "waiting" ? "" : "mut"}`}
                  style={item.status === "waiting" ? { color: "var(--good)" } : undefined}
                >
                  {HELP_STATUS[item.status]}
                </span>
              </Link>
            ))}
            <More query={cases} />
          </>
        )}
      </Loaded>
    </div>
  );
}
