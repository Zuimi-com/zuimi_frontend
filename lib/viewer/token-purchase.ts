// Match the backend's 15.78 NGN per ZTK and two-decimal token precision.
const TOKEN_PRICE_KOBO = 1578;
export const TOKEN_PRICE_NAIRA = TOKEN_PRICE_KOBO / 100;
export type PurchaseEntry = { unit: "naira" | "tokens"; value: string };

export function sanitizePurchaseInput(value: string): string {
  const cleaned = value.replace(/[^0-9.]/g, "");
  const [whole, ...fractions] = cleaned.split(".");
  return fractions.length ? `${whole}.${fractions.join("").slice(0, 2)}` : whole;
}

export function getPurchaseAmounts(entry: PurchaseEntry) {
  const [whole, fraction = ""] = sanitizePurchaseInput(entry.value).split(".");
  const hundredths = Number(whole || "0") * 100 + Number(fraction.padEnd(2, "0"));
  const scaled = hundredths * (entry.unit === "tokens" ? TOKEN_PRICE_KOBO : 100);
  if (!Number.isSafeInteger(scaled) || hundredths <= 0) {
    return { amountNaira: 0, amountText: "", tokensText: "0.00" };
  }
  // Round payment UP to the next kobo so fractional token orders are fully funded.
  const amountKobo = entry.unit === "tokens" ? Math.ceil(scaled / 100) : hundredths;
  const tokenHundredths = entry.unit === "tokens" ? hundredths : Math.floor(scaled / TOKEN_PRICE_KOBO);
  return {
    amountNaira: amountKobo / 100,
    amountText: (amountKobo / 100).toFixed(2),
    tokensText: (tokenHundredths / 100).toFixed(2),
  };
}
