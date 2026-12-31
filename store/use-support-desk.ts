import { create } from "zustand";

import type { ReportFilters } from "@/features/dashboard/service/reports";
import type { CaseFilters } from "@/features/dashboard/service/support/cases";
import type { PaymentFilters } from "@/features/dashboard/service/support/payments";
import type { UserFilters } from "@/features/dashboard/service/support/users";

type Filters = { cases: CaseFilters; users: UserFilters; payments: PaymentFilters; reports: ReportFilters };

interface SupportDeskState extends Filters {
  /** Changing a filter goes back to the first page, unless the change is the page itself. */
  setFilters: <Section extends keyof Filters>(section: Section, change: Filters[Section]) => void;
  resetFilters: (section: keyof Filters) => void;
}

const initial: Filters = { cases: {}, users: {}, payments: {}, reports: {} };

/** What each support list is showing, kept while an admin opens a person or a payment and comes back. */
export const useSupportDesk = create<SupportDeskState>((set) => ({
  ...initial,
  setFilters: (section, change) =>
    set((state) => ({ [section]: { ...state[section], page: 1, ...change } }) as Partial<SupportDeskState>),
  resetFilters: (section) => set({ [section]: {} } as Partial<SupportDeskState>),
}));
