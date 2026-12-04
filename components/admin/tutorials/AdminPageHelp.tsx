"use client";

import { BookOpen, ChevronDown } from "lucide-react";
import { useState } from "react";
import { useAdminTutorial } from "./AdminTutorialProvider";

export default function AdminPageHelp() {
  const { pageTutorials, startTutorial, isPlayback } = useAdminTutorial();
  const [open, setOpen] = useState(false);

  if (!pageTutorials.length) return null;

  return (
    <div className="sm:relative" data-tutorial="admin-page-help">
      <button
        type="button"
        onClick={() => !isPlayback && setOpen((value) => !value)}
        disabled={isPlayback}
        className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200 bg-white px-2.5 py-2 sm:gap-2 sm:px-3 text-sm font-semibold text-blue-700 shadow-sm hover:bg-blue-50 disabled:cursor-default"
        aria-expanded={open}
      >
        <BookOpen className="h-4 w-4" />
        Page Help
        {pageTutorials.length > 1 ? <ChevronDown className="h-4 w-4" /> : null}
      </button>
      {open ? (
        <div className="absolute inset-x-3 top-full z-40 mt-1 max-h-[min(50dvh,22rem)] overflow-y-auto sm:right-0 sm:left-auto sm:mt-2 sm:w-80 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          {pageTutorials.map((tutorial) => (
            <button
              key={tutorial.id}
              type="button"
              onClick={() => {
                setOpen(false);
                startTutorial(tutorial);
              }}
              className="w-full rounded-lg px-3 py-3 text-left hover:bg-slate-50"
            >
              <span className="block text-sm font-semibold text-slate-900">
                {tutorial.title}
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-500">
                {tutorial.description}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

