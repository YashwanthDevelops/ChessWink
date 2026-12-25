const DEFAULT_REMOTE_ORIGIN = "https://chesswink.onrender.com";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function readJsonObject(
  req: Request,
): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = await req.json();
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function apiUrl(
  path: string,
  origin = process.env.NEXT_PUBLIC_API_ORIGIN ?? "",
): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const cleanOrigin = origin.trim().replace(/\/+$/, "");
  return cleanOrigin ? `${cleanOrigin}${normalizedPath}` : normalizedPath;
}

export function friendRoomHref(
  code: string,
  isMobileBuild = process.env.NEXT_PUBLIC_MOBILE_BUILD === "1",
): string {
  const cleaned = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return isMobileBuild
    ? `/friends/room?code=${encodeURIComponent(cleaned)}`
    : `/play/${encodeURIComponent(cleaned)}`;
}

export function friendInviteUrl(
  code: string,
  currentOrigin?: string,
  isMobileBuild = process.env.NEXT_PUBLIC_MOBILE_BUILD === "1",
  apiOrigin = process.env.NEXT_PUBLIC_API_ORIGIN ?? "",
): string {
  const cleaned = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const cleanApi = apiOrigin.trim().replace(/\/+$/, "");
  const base = isMobileBuild
    ? cleanApi || DEFAULT_REMOTE_ORIGIN
    : (currentOrigin ?? "").replace(/\/+$/, "") || DEFAULT_REMOTE_ORIGIN;
  return `${base}/play/${encodeURIComponent(cleaned)}`;
}
