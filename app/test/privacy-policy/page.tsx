import { readFileSync } from "node:fs";
import { join } from "node:path";

import MarkdownIt from "markdown-it";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy Policy" };
// Read once, when the website is built.
export const dynamic = "force-static";

export default function PrivacyPolicyPage() {
  const text = readFileSync(join(process.cwd(), "app/test/privacy-policy/policy.md"), "utf8");
  return (
    <main className="page read">
      <Link href="/test" className="link mb-4">
        Back to Zuimi
      </Link>
      {/* Our own text, and markdown-it escapes any HTML in it. */}
      <article className="prose" dangerouslySetInnerHTML={{ __html: new MarkdownIt().render(text) }} />
    </main>
  );
}
