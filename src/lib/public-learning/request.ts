import "server-only";

export function getRequestIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || request.headers.get("x-real-ip") || null)?.slice(0, 64) ?? null;
}

export function getRequestUserAgent(request: Request) {
  return request.headers.get("user-agent")?.slice(0, 500) ?? null;
}

export function isSameOriginMutation(request: Request) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return false;

  const origin = request.headers.get("origin");
  if (!origin) return process.env.NODE_ENV !== "production";

  try {
    const originUrl = new URL(origin);
    // Nginx sets Host explicitly for this deployment. Prefer it over a
    // client-supplied X-Forwarded-Host so that header spoofing cannot make a
    // cross-origin mutation appear same-origin.
    const host = request.headers.get("host") ?? request.headers.get("x-forwarded-host");
    return Boolean(host) && originUrl.host === host;
  } catch {
    return false;
  }
}
