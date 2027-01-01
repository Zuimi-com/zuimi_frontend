const ID = "([0-9a-fA-F-]{36})";
/** The first match wins. The names are the ones the backend accepts. */
const SCREENS: [RegExp, string][] = [
  [/^$/, "home"],
  [/^discover/, "discover"],
  [new RegExp(`^films/${ID}`), "film"],
  [new RegExp(`^watch/${ID}`), "watch"],
  [/^me/, "library"],
  [/^community/, "community"],
  [/^notifications/, "notifications"],
  [/^wallet\/(buy|return)/, "buy_tokens"],
  [/^wallet/, "wallet"],
  [/^settings/, "settings"],
  [/^help/, "help"],
  [/^welcome/, "welcome"],
  [/^(sign-in|forgot-password)/, "sign_in"],
  [/^sign-up/, "sign_up"],
  [/^setup/, "setup"],
];

export function screenFor(pathname: string): { screen: string; film?: string } | null {
  const path = pathname.replace(/^\/test\/?/, "");
  for (const [pattern, screen] of SCREENS) {
    const match = pattern.exec(path);
    if (match) return match[1]?.length === 36 ? { screen, film: match[1] } : { screen };
  }
  return null;
}
