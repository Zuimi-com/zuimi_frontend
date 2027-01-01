import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { axiosInstance } from "@/lib/axios";

/** Every duration is in seconds. "Typical" is the middle value, and null means there is nothing to measure yet. */
export type Usage = { people: number; visits: number; seconds: number; seconds_per_visit: number | null };
export type Stop = "first_quarter" | "second_quarter" | "third_quarter" | "last_quarter" | "finished";
export type Plays = {
  plays: number;
  people: number;
  not_measured: number;
  typical_seconds: number | null;
  stopped_in: Record<Stop, number>;
};
export type FilmInterest = {
  film: string;
  title: string;
  views: number;
  viewers: number;
  now_own: number;
  not_bought: number;
  seconds_per_view: number;
  trailer_plays: number;
  trailer_reached_percent: number | null;
};
export type TokenStep = "opened" | "amount" | "method" | "checkout";
export type InsightsReport = {
  total: Usage;
  web: Usage;
  mobile: Usage;
  sections: { screen: string; label: string; seconds: number; people: number; opened: number }[];
  films: FilmInterest[];
  trailers: Plays;
  film_plays: Plays;
  token_purchases: {
    opened: number;
    entered_amount: number;
    went_to_paystack: number;
    paid: number;
    typical_seconds: Record<"on_screen" | "before_typing" | "before_paystack" | "on_paystack", number | null>;
    left: { after: TokenStep; times: number; typical_seconds: number | null }[];
    with_errors: number;
    asked_someone: number;
  };
  film_purchases: {
    opened: number;
    bought: number;
    left: number;
    failed: number;
    short_of_tokens: number;
    typical_seconds: number | null;
  };
  joining: { screen: string; label: string; visitors: number; seconds_per_view: number | null }[];
};
export type InsightsFilters = { days: number; platform: "" | "web" | "mobile" };

export const useInsights = (filters: InsightsFilters) =>
  useQuery({
    queryKey: ["insights", filters],
    placeholderData: keepPreviousData,
    queryFn: async () => (await axiosInstance.get<InsightsReport>("/insights/report", { params: filters })).data,
  });
