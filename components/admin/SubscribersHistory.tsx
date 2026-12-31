"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { exportCsv } from "@/features/dashboard/activity";
import { useAdminTutorial } from "@/components/admin/tutorials/AdminTutorialProvider";
import { NewsletterSubscriber } from "@/features/dashboard/service/newsletter";

const demoSubscribers: NewsletterSubscriber[] = [
  {
    id: "demo-subscriber-1",
    email: "amina@example.com",
    first_name: "Amina",
    last_name: "Okafor",
    subscribed_at: "2026-09-10T09:30:00Z",
  },
  {
    id: "demo-subscriber-2",
    email: "tunde@example.com",
    first_name: "Tunde",
    last_name: "Adeleke",
    subscribed_at: "2026-09-08T15:45:00Z",
  },
];

export default function SubscribersTable({
  rows,
}: {
  rows: NewsletterSubscriber[];
}) {
  const { isPlayback } = useAdminTutorial();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const matches = isPlayback ? demoSubscribers : rows.filter(row =>
    [row.email,row.first_name,row.last_name].join(" ").toLowerCase().includes(search.toLowerCase().trim()));
  const size = 25;
  const current = Math.min(page, Math.max(0, Math.ceil(matches.length / size) - 1));
  const start = current * size;
  const displayedRows = matches.slice(start,start+size);

  return (
    <section
      data-tutorial="subscriber-overview"
      className="w-full overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-end justify-between gap-2 px-4 py-4 sm:gap-4 sm:px-5">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Subscribers</h1>
          <p className="mt-1 text-sm text-gray-600">
            Newsletter recipients and the date they joined.
          </p>
        </div>
        <p data-tutorial="subscriber-total" className="text-sm font-semibold text-gray-700">
          {matches.length.toLocaleString()} total
        </p>
      </div>
      {!isPlayback && <div className="aw-filters px-5">
        <input type="search" aria-label="Search subscribers" placeholder="Search names or emails" value={search} onChange={event=>{setSearch(event.target.value);setPage(0)}}/>
        <button type="button" className="aw-btn" disabled={!matches.length} onClick={()=>exportCsv("zuimi-subscribers",[
          ["Email","First name","Last name","Subscribed"],
          ...matches.map(r=>[r.email,r.first_name??"",r.last_name??"",r.subscribed_at]),
        ])}><Download size={16}/>Export CSV</button>
      </div>}
      <div role="region" aria-label="Subscribers table" tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-600">Email</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-600">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-600">Subscribed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {displayedRows.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-6 py-8 text-center text-sm text-gray-500">
                  No subscribers found.
                </td>
              </tr>
            ) : (
              displayedRows.map((row, index) => (
                <tr key={row.id} className="hover:bg-gray-50">
                  <td
                    data-tutorial={index === 0 ? "subscriber-email" : undefined}
                    className="px-6 py-4 text-sm font-medium text-gray-900"
                  >
                    {row.email}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">
                    {[row.first_name, row.last_name].filter(Boolean).join(" ") || "—"}
                  </td>
                  <td
                    data-tutorial={index === 0 ? "subscriber-date" : undefined}
                    className="px-6 py-4 text-sm text-gray-600"
                  >
                    {new Date(row.subscribed_at).toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {matches.length>size && <div className="flex flex-wrap items-center gap-3 border-t p-4 text-sm">
        <span aria-live="polite" className="mr-auto">{start + 1}–{start + displayedRows.length} of {matches.length}</span>
        <button className="aw-btn" disabled={!current} onClick={()=>setPage(current-1)}>Previous</button>
        <button className="aw-btn" disabled={start+size>=matches.length} onClick={()=>setPage(current+1)}>Next</button>
      </div>}
    </section>
  );
}

