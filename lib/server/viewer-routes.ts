/** The backend routes the viewer site may reach. Everything else answers 404,
 * so admin, moderation and operator endpoints stay out of this session's reach. */
const ID = "[0-9a-fA-F-]{36}";
const route = (methods: string, pattern: string) => ({
  methods: methods.split(" "),
  pattern: new RegExp(`^${pattern}$`),
});

const ROUTES = [
  route("GET", "movies"),
  route("GET", `movies/${ID}`),
  route("GET", "movies/(recommendations|my-purchases|genres)"),
  route("POST", "movies/(buy-movie|gift-movie)"),
  route("GET", "movies/library"),
  route("PUT DELETE", `movies/library/saved/${ID}`),
  route("POST", "movies/library/playlists"),
  route("PATCH DELETE", `movies/library/playlists/${ID}`),
  route("PUT DELETE", `movies/library/playlists/${ID}/movies/${ID}`),

  route("GET PUT", "user/profile"),
  route("POST", "user/profile/(upload-picture|check-availability|request-contact-change|confirm-contact-change)"),
  route("POST", "user/change-password"),
  route("POST", "user/security/2fa/(request|confirm|disable)"),

  route("GET", "wallet"),
  route("GET", "wallet/(transactions|friends|friends/search|friends/requests|transfer/pending|transfer/recipient-lookup)"),
  route("POST", "wallet/(transfer|friends/request)"),
  route("POST", "wallet/friends/requests/\\d+/respond"),
  route("POST", "paystack/(start|verify)"),

  route("GET", "notifications"),
  route("POST", `notifications/(read-all|${ID}/read)`),
  route("POST", "newsletter/subscribe"),

  route("GET PUT", "insights/choice"),

  route("GET POST", "support/my-cases"),
  route("GET", "support/my-cases/(payments|\\d+)"),
  route("POST", "support/my-cases/\\d+/reply"),

  route("GET", "community/(feed|notifications|notifications/unread-count|reports/guidelines|profiles/blocks)"),
  route("GET POST", "community/(posts|comments|reports|verification-requests)"),
  route("GET PATCH DELETE", `community/(posts|comments)/${ID}`),
  route("PUT DELETE", `community/(posts|comments)/${ID}/like`),
  route("GET PUT POST DELETE", `community/posts/repost/(film|post|comment)/${ID}`),
  route("PATCH", "community/profiles/me"),
  route("GET", `community/profiles/${ID}(/followers|/following)?`),
  route("PUT DELETE", `community/profiles/${ID}/(follow|block)`),
  route("GET", "community/tracks"),
  route("PUT DELETE", `community/tracks/${ID}/interest`),
  route("POST", `community/notifications/(read-all|${ID}/read)`),
];

export function isViewerRoute(method: string, path: string[]) {
  const joined = path.filter(Boolean).join("/");
  return ROUTES.some((item) => item.methods.includes(method) && item.pattern.test(joined));
}
