"use client";

import { CircleHelp } from "lucide-react";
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
        className="aw-icon flex" title="Page Help"
        aria-expanded={open}
      >
        <CircleHelp size={19} />
        <span className="sr-only">Page Help</span>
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

