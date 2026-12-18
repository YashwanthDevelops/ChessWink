import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  isAdminConfigured,
  verifyAdminPassword,
  verifyAdminSessionToken,
} from "../src/lib/adminAuth";
import {
  GET as adminAuthGet,
  POST as adminAuthPost,
  DELETE as adminAuthDelete,
} from "../src/app/api/admin/auth/route";
import {
  GET as adminRoomsGet,
  POST as adminRoomsPost,
} from "../src/app/api/admin/rooms/route";
import {
  POST as adminRoomPost,
  DELETE as adminRoomDelete,
} from "../src/app/api/admin/rooms/[code]/route";
import { createRoom, getRoom, joinRoom } from "../src/lib/roomStore";

process.env.CHESSWINK_ROOM_DIR = mkdtempSync(
  join(tmpdir(), "chesswink-admin-"),
);

test("admin auth fails closed when secret is unset and validates password + signed session tokens", async () => {
  const prev = process.env.CHESSWINK_ADMIN_SECRET;
  delete process.env.CHESSWINK_ADMIN_SECRET;
  try {
    assert.equal(isAdminConfigured(), false);
    assert.equal(verifyAdminPassword("anything123"), false);
    assert.equal(createAdminSessionToken(), null);

    const statusRes = await adminAuthGet(new Request("http://localhost/api/admin/auth"));
    assert.deepEqual(await statusRes.json(), {
      configured: false,
      authenticated: false,
    });

    const unconfiguredLogin = await adminAuthPost(
      new Request("http://localhost/api/admin/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: "secret-password-123" }),
      }),
    );
    assert.equal(unconfiguredLogin.status, 503);

    process.env.CHESSWINK_ADMIN_SECRET = "my-super-owner-pass-2026";
    assert.equal(isAdminConfigured(), true);
    assert.equal(verifyAdminPassword("wrong-password"), false);
    assert.equal(verifyAdminPassword("my-super-owner-pass-2026"), true);

    const token = createAdminSessionToken();
    assert.ok(token);
    assert.equal(verifyAdminSessionToken(token), true);
    assert.equal(verifyAdminSessionToken(token + "a"), false);
    assert.equal(verifyAdminSessionToken("1.00000000000000000000000000000000." + "0".repeat(64)), false);
  } finally {
    if (prev === undefined) delete process.env.CHESSWINK_ADMIN_SECRET;
    else process.env.CHESSWINK_ADMIN_SECRET = prev;
  }
});

test("admin routes require signed cookie, list/close/delete/purge rooms, and never leak seat tokens", async () => {
  const prev = process.env.CHESSWINK_ADMIN_SECRET;
  process.env.CHESSWINK_ADMIN_SECRET = "owner-secret-key-9999";
  try {
    // Unauthenticated request rejected
    const unauth = await adminRoomsGet(
      new Request("http://localhost/api/admin/rooms"),
    );
    assert.equal(unauth.status, 401);

    // Wrong password rejected
    const badLogin = await adminAuthPost(
      new Request("http://localhost/api/admin/auth", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-real-ip": "10.0.0.42",
        },
        body: JSON.stringify({ password: "wrong" }),
      }),
    );
    assert.equal(badLogin.status, 401);

    // Correct password sets HttpOnly signed cookie
    const goodLogin = await adminAuthPost(
      new Request("http://localhost/api/admin/auth", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-real-ip": "10.0.0.42",
        },
        body: JSON.stringify({ password: "owner-secret-key-9999" }),
      }),
    );
    assert.equal(goodLogin.status, 200);
    const setCookie = goodLogin.headers.get("set-cookie") ?? "";
    assert.match(setCookie, new RegExp(`${ADMIN_COOKIE_NAME}=`));
    assert.match(setCookie, /HttpOnly/i);
    const cookiePair = setCookie.split(";")[0];

    // Create two rooms
    const r1 = createRoom({
      creatorName: "Alice",
      side: "white",
      whiteBaseSec: 180,
      blackBaseSec: 180,
      incSec: 2,
      timeControlLabel: "3 + 2",
    });
    joinRoom(r1.room.code, "Bob");
    const r2 = createRoom({
      creatorName: "Cara",
      side: "white",
      whiteBaseSec: 300,
      blackBaseSec: 300,
      incSec: 0,
      timeControlLabel: "5 + 0",
    });

    // List rooms with signed cookie — never leaks seatToken
    const listRes = await adminRoomsGet(
      new Request("http://localhost/api/admin/rooms", {
        headers: { cookie: cookiePair },
      }),
    );
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.ok(listBody.counts.total >= 2);
    assert.equal(JSON.stringify(listBody).includes(r1.seatToken), false);

    // Force-close r1
    const closeRes = await adminRoomPost(
      new Request(`http://localhost/api/admin/rooms/${r1.room.code}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookiePair },
        body: JSON.stringify({ action: "close" }),
      }),
      { params: Promise.resolve({ code: r1.room.code }) },
    );
    assert.equal(closeRes.status, 200);
    assert.equal(getRoom(r1.room.code)?.status, "finished");
    assert.equal(getRoom(r1.room.code)?.termination, "Closed by admin");

    // Purge finished removes r1, keeps waiting r2
    const purgeRes = await adminRoomsPost(
      new Request("http://localhost/api/admin/rooms", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookiePair },
        body: JSON.stringify({ action: "purgeFinished" }),
      }),
    );
    assert.equal(purgeRes.status, 200);
    assert.equal((await purgeRes.json()).purged, 1);
    assert.equal(getRoom(r1.room.code), null);
    assert.ok(getRoom(r2.room.code));

    // Delete r2
    const delRes = await adminRoomDelete(
      new Request(`http://localhost/api/admin/rooms/${r2.room.code}`, {
        method: "DELETE",
        headers: { cookie: cookiePair },
      }),
      { params: Promise.resolve({ code: r2.room.code }) },
    );
    assert.equal(delRes.status, 200);
    assert.equal(getRoom(r2.room.code), null);

    // Logout clears cookie
    const logoutRes = await adminAuthDelete();
    assert.match(logoutRes.headers.get("set-cookie") ?? "", /Max-Age=0/);
  } finally {
    if (prev === undefined) delete process.env.CHESSWINK_ADMIN_SECRET;
    else process.env.CHESSWINK_ADMIN_SECRET = prev;
  }
});
