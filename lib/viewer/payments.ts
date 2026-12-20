import { api } from "./api";

export type Payment = { status: "PENDING" | "SUCCESS" | "FAILED"; fulfilled: boolean; tokens: string };

const NEXT_KEY = "zuimi:viewer-after-payment";

/** Starts a Paystack checkout. Without a return address the link can be given to someone else. */
export const startPayment = (amount: string, callback_url?: string) =>
  api<{ reference: string; authorization_url: string }>("paystack/start", {
    method: "POST",
    body: callback_url ? { amount, callback_url } : { amount },
  });

/** Paystack can confirm a little after the viewer comes back, so ask a few times. */
export async function confirmPayment(reference: string, attempts = 5): Promise<Payment> {
  for (let attempt = 1, wait = 1500; ; attempt += 1, wait *= 2) {
    const payment = await api<Payment>("paystack/verify", { method: "POST", body: { reference } });
    if (payment.fulfilled || payment.status === "FAILED" || attempt === attempts) return payment;
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

/** Remembers the film someone was topping up for while they are away on Paystack. */
export const rememberFilm = (id: string | null) =>
  id ? window.sessionStorage.setItem(NEXT_KEY, id) : window.sessionStorage.removeItem(NEXT_KEY);
export const rememberedFilm = () => window.sessionStorage.getItem(NEXT_KEY);
