import type { Metadata } from "next";

import ViewerRoot from "@/components/viewer/ViewerRoot";

import "./viewer.css";

export const metadata: Metadata = {
  title: { default: "Zuimi", template: "%s | Zuimi" },
  description: "Watch African films on Zuimi.",
  // Testing area: keep it out of search results until it replaces the home page.
  robots: { index: false, follow: false },
};

export default function ViewerLayout({ children }: { children: React.ReactNode }) {
  return <ViewerRoot>{children}</ViewerRoot>;
}
