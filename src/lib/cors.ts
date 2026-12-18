const ALLOWED_ORIGINS = new Set([
  "https://localhost",
  "http://localhost",
  "capacitor://localhost",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://chesswink.onrender.com",
]);

for (const envOrigin of [
  process.env.NEXT_PUBLIC_API_ORIGIN,
  process.env.RENDER_EXTERNAL_URL,
]) {
  const clean = envOrigin?.trim().replace(/\/+$/, "");
  if (clean) ALLOWED_ORIGINS.add(clean);
}

export function corsHeaders(req?: Request): Record<string, string> {
  const origin = req?.headers.get("origin")?.trim() ?? "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

export function corsPreflight(req: Request): Response {
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}
