import Link from "next/link";
import { ReactNode } from "react";

/** The title of a page below another one. Phones show both in the bar at the top instead. */
export default function PageHead({ title, back, children }: { title: string; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <div className="only-wide mb-5">
      {back && (
        <Link className="link" href={back.href}>
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="h1 grow">{title}</h1>
        {children}
      </div>
    </div>
  );
}
