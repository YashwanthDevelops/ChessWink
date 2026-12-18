import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export const ADMIN_COOKIE_NAME = "cw_admin_session";
const SESSION_TTL_SEC = 12 * 60 * 60; // 12 hours
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILURES = 5;

const loginFailures = new Map<string, number[]>();

function getSecret(): string | null {
  const raw = process.env.CHESSWINK_ADMIN_SECRET?.trim();
  if (!raw || raw.length < 8) return null;
  return raw;
}

export function isAdminConfigured(): boolean {
  return getSecret() !== null;
}

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function verifyAdminPassword(candidate: string): boolean {
  const secret = getSecret();
  if (!secret || !candidate) return false;
  return timingSafeEqual(sha256(secret), sha256(candidate));
}

function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

export function createAdminSessionToken(nowMs = Date.now()): string | null {
  const secret = getSecret();
  if (!secret) return null;
  const exp = Math.floor(nowMs / 1000) + SESSION_TTL_SEC;
  const nonce = randomBytes(16).toString("hex");
  const payload = `${exp}.${nonce}`;
  const sig = signPayload(payload, secret);
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(
  token: string | null | undefined,
  nowMs = Date.now(),
): boolean {
  const secret = getSecret();
  if (!secret || !token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  if (!/^\d+$/.test(expStr) || !/^[a-f0-9]{32}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(sig)) {
    return false;
  }
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= Math.floor(nowMs / 1000)) return false;
  const expected = signPayload(`${expStr}.${nonce}`, secret);
  const a = Buffer.from(sig, "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function isAdminRequest(req: Request, nowMs = Date.now()): boolean {
  const token = parseCookie(req.headers.get("cookie"), ADMIN_COOKIE_NAME);
  return verifyAdminSessionToken(token, nowMs);
}

export function buildAdminSetCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SEC}${secure}`;
}

export function buildAdminClearCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${ADMIN_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function adminClientIp(req: Request): string {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const rightmost = parts.at(-1);
    if (rightmost) return rightmost;
  }
  return "local";
}

export function isLoginRateLimited(ip: string, nowMs = Date.now()): boolean {
  const recent = (loginFailures.get(ip) ?? []).filter(
    (ts) => nowMs - ts < LOGIN_WINDOW_MS,
  );
  if (recent.length === 0) loginFailures.delete(ip);
  else loginFailures.set(ip, recent);
  return recent.length >= MAX_LOGIN_FAILURES;
}

export function recordLoginFailure(ip: string, nowMs = Date.now()): void {
  const recent = (loginFailures.get(ip) ?? []).filter(
    (ts) => nowMs - ts < LOGIN_WINDOW_MS,
  );
  recent.push(nowMs);
  loginFailures.set(ip, recent);
}

export function clearLoginFailures(ip: string): void {
  loginFailures.delete(ip);
}
