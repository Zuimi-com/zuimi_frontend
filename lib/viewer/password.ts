export const PASSWORD_RULE = "At least 8 characters, with an upper and lower case letter, a number and a symbol.";

/** The backend's rule, checked early so people see it before they submit. */
export const isStrongPassword = (value: string) =>
  value.length >= 8 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** "0803 123 4567" and "+234 803 123 4567" are the same Nigerian number. */
export function normalizePhone(value: string) {
  const digits = value.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("0")) return `+234${digits.slice(1)}`;
  return digits.startsWith("234") ? `+${digits}` : digits;
}
