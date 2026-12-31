"use client";

import { useQuery } from "@tanstack/react-query";

import PageHead from "@/components/viewer/PageHead";
import { Loaded } from "@/components/viewer/ui";
import { api } from "@/lib/viewer/api";
import type { Guidelines } from "@/lib/viewer/types";

export default function GuidelinesPage() {
  const guidelines = useQuery({
    queryKey: ["community-guidelines"],
    queryFn: () => api<Guidelines>("community/reports/guidelines"),
    staleTime: Infinity,
  });
  const list = (title: string, items: string[]) => (
    <section className="mb-7">
      <h2 className="h3 mb-2.5">{title}</h2>
      <ul className="list-disc space-y-1.5 pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
  return (
    <div className="page read">
      <PageHead title="Community guidelines" back={{ href: "/test/community", label: "Back to the community" }} />
      <Loaded query={guidelines}>
        {(data) => (
          <>
            {list("What we protect", data.protected)}
            {list("What we ask", data.principles)}
            {list("What isn’t allowed", data.prohibited)}
          </>
        )}
      </Loaded>
    </div>
  );
}
