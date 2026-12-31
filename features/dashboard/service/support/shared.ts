import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import { adminError } from "@/features/dashboard/permissions";
import { axiosInstance } from "@/lib/axios";

export type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] };

export type SupportPerson = {
  id: string;
  name: string;
  user_name: string | null;
  email: string;
  profile_picture: string | null;
  is_active: boolean;
  online: boolean;
  last_seen_at: string | null;
};

/** Every support screen lives under this key: one fix can change a person, a payment and a case at once. */
export const SUPPORT = "support";

type Params = Record<string, string | number | boolean | undefined>;

export async function fetchSupport<T>(path: string, params?: Params) {
  const response = await axiosInstance.get<T>(`/support/${path}`, { params });
  return response.data;
}

export async function postSupport<T>(path: string, body: object = {}) {
  const response = await axiosInstance.post<T>(`/support/${path}`, body);
  return response.data;
}

/** A change made by support, which refreshes everything on the support desk. */
export function useSupportMutation<Input, Result>(change: (input: Input) => Promise<Result>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: () => client.invalidateQueries({ queryKey: [SUPPORT] }),
  });
}

/** The server answered and refused, such as 403 or 404. Asking again gives the same answer. */
export const refused = (error: unknown) => {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  return status !== undefined && status >= 400 && status < 500;
};

export const notFound = (error: unknown) => axios.isAxiosError(error) && error.response?.status === 404;

/** The server's own explanation, such as how many tokens may still be given today. */
export function supportErrorText(error: unknown) {
  const body = axios.isAxiosError(error) ? error.response?.data : undefined;
  return body && typeof body === "object"
    ? adminError(body as Record<string, unknown>)
    : "The request could not be completed. Check your connection and try again.";
}
