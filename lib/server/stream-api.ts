import "server-only";

/** STREAM_API_URL is the streaming service's address, e.g. https://stream.zuimi.com */
export function streamUrl(path: string) {
  const configured = process.env.STREAM_API_URL?.trim().replace(/\/+$/, "");
  if (!configured && process.env.NODE_ENV === "production") throw new Error("STREAM_API_URL is not set.");
  return `${configured || "http://localhost:8081"}${path}`;
}

/** The viewer's address as reported by the reverse proxy in front of this site. */
export function viewerAddress(headers: Headers) {
  const address = headers.get("x-real-ip") || headers.get("x-forwarded-for")?.split(",")[0] || "";
  return /^[0-9a-fA-F.:]{3,45}$/.test(address.trim()) ? address.trim() : null;
}
