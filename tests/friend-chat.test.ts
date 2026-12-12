import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  applyRoomMove,
  applyRoomAction,
  createRoom,
  getRoom,
  joinRoom,
  toPublicSnapshot,
} from "../src/lib/roomStore";
import { GET, POST } from "../src/app/api/rooms/[code]/chat/route";

process.env.CHESSWINK_ROOM_DIR = mkdtempSync(join(tmpdir(), "chesswink-chat-"));

const createMatch = () =>
  createRoom({
    creatorName: "Alice",
    side: "white",
    whiteBaseSec: 120,
    blackBaseSec: 120,
    incSec: 0,
    timeControlLabel: "2 minutes",
  });

const call = async (
  handler: typeof GET | typeof POST,
  code: string,
  options: { token?: string; body?: object } = {},
) => {
  const req = new Request(`http://localhost/api/rooms/${code}/chat`, {
    method: handler === GET ? "GET" : "POST",
    headers: {
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.body ? { "content-type": "application/json" } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  return handler(req, { params: Promise.resolve({ code }) });
};

const post = (
  code: string,
  token: string,
  matchId: string,
  clientId: string,
  text: string,
) => call(POST, code, { token, body: { matchId, clientId, text } });

test("private room chat requires a seated player and never exposes seat tokens", async () => {
  const host = createMatch();
  const code = host.room.code;
  const guest = joinRoom(code, "Bob")!;
  const spectator = joinRoom(code, "Spectator")!;

  assert.equal(spectator.role, "spectator");
  assert.equal((await call(GET, code)).status, 401);
  assert.equal((await call(GET, code, { token: "f".repeat(48) })).status, 403);
  assert.equal(
    (await call(GET, "NOPE00", { token: host.seatToken })).status,
    404,
  );

  const sent = await post(
    code,
    host.seatToken,
    host.room.matchId,
    "a".repeat(32),
    "Good game!",
  );
  assert.equal(sent.status, 200);
  const body = await sent.json();
  assert.equal(body.matchId, host.room.matchId);
  assert.equal(body.messages.length, 1);
  assert.equal(body.messages[0].text, "Good game!");

  const guestRead = await call(GET, code, { token: guest.seatToken! });
  assert.equal(guestRead.status, 200);
  const payload = await guestRead.json();
  assert.equal(payload.messages[0].from, "w");
  assert.equal(JSON.stringify(payload).includes(host.seatToken), false);

  const snapshot = toPublicSnapshot(getRoom(code)!);
  assert.equal(snapshot.chatRevision, 1);
  assert.equal(JSON.stringify(snapshot).includes("Good game!"), false);
  assert.equal(JSON.stringify(snapshot).includes(host.seatToken), false);

  // Spectators have no seat token, so they cannot read or post private chat.
  assert.equal((await call(GET, code, { token: "" })).status, 401);
  const invalid = await post(
    code,
    "f".repeat(48),
    host.room.matchId,
    "b".repeat(32),
    "hello",
  );
  assert.equal(invalid.status, 403);
});

test("chat retries deduplicate and stale match IDs cannot carry messages into rematches", async () => {
  const host = createMatch();
  const code = host.room.code;
  const guest = joinRoom(code, "Bob")!;
  const oldMatchId = host.room.matchId;
  const clientId = "c".repeat(32);

  for (let i = 0; i < 2; i++) {
    assert.equal(
      (await post(code, host.seatToken, oldMatchId, clientId, "Retry-safe"))
        .status,
      200,
    );
  }
  const before = await call(GET, code, { token: guest.seatToken! });
  assert.equal((await before.json()).messages.length, 1);

  // Fool's mate completes the match before rematching.
  for (const [token, from, to] of [
    [host.seatToken, "f2", "f3"],
    [guest.seatToken!, "e7", "e5"],
    [host.seatToken, "g2", "g4"],
    [guest.seatToken!, "d8", "h4"],
  ] as const) {
    const result = applyRoomMove({ code, seatToken: token, from, to });
    assert.equal(result.ok, true);
  }
  const finished = getRoom(code)!;
  assert.equal(finished.status, "finished");
  assert.equal(finished.winner, "b");
  assert.equal(finished.termination, "Checkmate");
  assert.equal(finished.turnStartedAt, null);
  assert.equal(finished.fen.split(" ")[1], "w");
  assert.equal(finished.ply, 4);

  assert.equal(
    (
      await post(
        code,
        guest.seatToken!,
        oldMatchId,
        "d".repeat(32),
        "After mate",
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await call(POST, code, {
        token: guest.seatToken!,
        body: { matchId: oldMatchId, clientId: "e".repeat(32), text: "" },
      })
    ).status,
    400,
  );

  // A mate stops the active clock and records the final position.
  const clocksAtMate = { white: finished.whiteMs, black: finished.blackMs };
  await new Promise((resolve) => setTimeout(resolve, 30));
  const stillFinished = getRoom(code)!;
  assert.equal(stillFinished.turnStartedAt, null);
  assert.deepEqual(
    { white: stillFinished.whiteMs, black: stillFinished.blackMs },
    clocksAtMate,
  );

  assert.equal(toPublicSnapshot(stillFinished).chatRevision, 2);
  applyRoomAction({ code, seatToken: host.seatToken, action: "rematch" });
  const rematch = applyRoomAction({
    code,
    seatToken: guest.seatToken!,
    action: "rematch",
  });
  assert.equal(rematch.ok, true);
  if (!rematch.ok) return;
  assert.notEqual(rematch.room.matchId, oldMatchId);
  assert.equal(rematch.room.chatRevision, 3);
  assert.equal(rematch.room.ply, 0);
  assert.equal(rematch.room.pgn, "");

  const stale = await post(
    code,
    host.seatToken,
    oldMatchId,
    "f".repeat(32),
    "Must not leak",
  );
  assert.equal(stale.status, 409);
  const fresh = await call(GET, code, { token: host.seatToken });
  assert.deepEqual((await fresh.json()).messages, []);
});
