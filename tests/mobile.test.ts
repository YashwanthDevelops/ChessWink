import assert from "node:assert/strict";
import test from "node:test";
import { apiUrl, friendInviteUrl, friendRoomHref } from "../src/lib/api";
import { corsHeaders, corsPreflight } from "../src/lib/cors";

test("apiUrl keeps relative paths on web and prefixes remote origin on mobile", () => {
  assert.equal(apiUrl("/api/rooms", ""), "/api/rooms");
  assert.equal(apiUrl("api/rooms", ""), "/api/rooms");
  assert.equal(
    apiUrl("/api/rooms/ABC123", "https://chesswink.onrender.com/"),
    "https://chesswink.onrender.com/api/rooms/ABC123",
  );
});

test("friendRoomHref routes to /play/[code] on web and /friends/room?code= on mobile", () => {
  assert.equal(friendRoomHref("ab-12c3", false), "/play/AB12C3");
  assert.equal(friendRoomHref("ab-12c3", true), "/friends/room?code=AB12C3");
});

test("friendInviteUrl produces a shareable web invite URL even inside Capacitor", () => {
  assert.equal(
    friendInviteUrl("abc123", "https://localhost", true, "https://chesswink.onrender.com"),
    "https://chesswink.onrender.com/play/ABC123",
  );
  assert.equal(
    friendInviteUrl("abc123", "http://localhost:3000", false, ""),
    "http://localhost:3000/play/ABC123",
  );
});

test("room CORS helper allows Capacitor WebView origins and answers OPTIONS preflight", () => {
  const req = new Request("https://chesswink.onrender.com/api/rooms", {
    method: "OPTIONS",
    headers: { origin: "https://localhost" },
  });
  const headers = corsHeaders(req);
  assert.equal(headers["Access-Control-Allow-Origin"], "https://localhost");
  assert.match(headers["Access-Control-Allow-Methods"], /POST/);
  assert.match(headers["Access-Control-Allow-Headers"], /Authorization/);

  const preflight = corsPreflight(req);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), "https://localhost");

  const untrusted = new Request("https://chesswink.onrender.com/api/rooms", {
    method: "POST",
    headers: { origin: "https://evil.example" },
  });
  assert.equal(corsHeaders(untrusted)["Access-Control-Allow-Origin"], undefined);
});
