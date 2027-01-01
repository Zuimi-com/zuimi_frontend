import {
  BookOpen,
  ChartNoAxesColumn,
  MessagesSquare,
  UserSearch,
  MailX,
  CreditCard,
  CalendarRange,
  Clapperboard,
  Contact,
  Fingerprint,
  Flag,
  History,
  Images,
  Inbox,
  LayoutDashboard,
  PenLine,
  Send,
  ShieldCheck,
  UserRoundCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { canVisitAdminPage, type AdminUser } from "@/features/dashboard/permissions";
import type { AdminSection } from "@/types/admin";

type Destination = { path: AdminSection; label: string };
type Item = Destination & { icon: LucideIcon; tabs?: Destination[] };

const groups: { title: string; items: Item[] }[] = [
  {
    title: "Workspace",
    items: [
      { path: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { path: "/admin/review", label: "Review queue", icon: Inbox },
      { path: "/admin/insights", label: "Viewer activity", icon: ChartNoAxesColumn },
      { path: "/eco/boarddash/55019", label: "Coordination board", icon: CalendarRange },
    ],
  },
  {
    title: "Support desk",
    items: [
      { path: "/admin/support", label: "Case inbox", icon: MessagesSquare },
      { path: "/admin/support/users", label: "User directory", icon: UserSearch },
      { path: "/admin/support/payments", label: "Payment review", icon: CreditCard },
      { path: "/admin/reports", label: "Reports", icon: Flag },
      { path: "/admin/support/blocked-emails", label: "Blocked emails", icon: MailX },
    ],
  },
  {
    title: "Content",
    items: [
      { path: "/admin/movies", label: "Films", icon: Clapperboard },
      {
        path: "/admin/producers",
        label: "People & genres",
        icon: Contact,
        tabs: [
          { path: "/admin/producers", label: "Producers" },
          { path: "/admin/directors", label: "Directors" },
          { path: "/admin/actors", label: "Actors" },
          { path: "/admin/genres", label: "Genres" },
        ],
      },
      { path: "/admin/creator-applications", label: "Creator applications", icon: UserRoundCheck },
      { path: "/admin/forensics", label: "Forensics", icon: Fingerprint },
    ],
  },
  {
    title: "Outreach",
    items: [
      { path: "/admin/newsletter", label: "Newsletters", icon: Send },
      { path: "/admin/compose-letter", label: "Compose letter", icon: PenLine },
      { path: "/admin/subscribers", label: "Subscribers", icon: Users },
      { path: "/admin/images", label: "Image library", icon: Images },
    ],
  },
  {
    title: "Administration",
    items: [
      {
        path: "/admin/admins",
        label: "Team & access",
        icon: ShieldCheck,
        tabs: [
          { path: "/admin/admins", label: "Admin access" },
          { path: "/admin/operators", label: "Operators" },
        ],
      },
      { path: "/admin/audit", label: "Audit history", icon: History },
      { path: "/admin/tutorials", label: "Tutorials & Help", icon: BookOpen },
    ],
  },
];

// A producer-only account and a catalogue-only account have different first tabs.
export function navigation(admin: AdminUser | null) {
  const visible = ({ path }: Destination) =>
    canVisitAdminPage(admin, path) &&
    (path !== "/admin/operators" || admin?.capabilities?.manage_operators === true);
  return groups
    .map((group) => ({
      ...group,
      items: group.items
        .map((item) => {
          const tabs = item.tabs?.filter(visible);
          return { ...item, tabs, path: tabs?.[0]?.path ?? item.path };
        })
        .filter(visible),
    }))
    .filter((group) => group.items.length);
}

export const initials = (email: string) =>
  email
    .split("@")[0]
    .split(/[._ -]+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
