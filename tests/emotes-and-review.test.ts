import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ALLOWED_EMOTES,
  ANIMATED_EMOTES,
  QUICK_TAUNTS,
  parseEmoteText,
} from "../src/lib/emotes";
import {
  applyRoomAction,
  applyRoomMove,
  createRoom,
  getRoom,
  joinRoom,
  subscribeRoom,
  toPublicSnapshot,
} from "../src/lib/roomStore";
import { GET, POST } from "../src/app/api/rooms/[code]/review/route";
import {
  analyzePgn,
  buildFullReview,
  estimateGameRating,
} from "../src/engine/reviewEngine";
import { REVIEW_CACHE_VERSION } from "../src/engine/cache";
import { REVIEW_DEPTH } from "../src/engine/stockfishBridge";

process.env.CHESSWINK_ROOM_DIR = mkdtempSync(
  join(tmpdir(), "chesswink-emote-review-"),
);

const newMatch = () =>
  createRoom({
    creatorName: "Alice",
    side: "white",
    whiteBaseSec: 180,
    blackBaseSec: 180,
    incSec: 2,
    timeControlLabel: "3 + 2",
  });

const callReview = (
  method: "GET" | "POST",
  code: string,
  options: { token?: string; query?: string; body?: object } = {},
) => {
  const url = `http://localhost/api/rooms/${code}/review${options.query ? `?${options.query}` : ""}`;
  const req = new Request(url, {
    method,
    headers: {
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.body ? { "content-type": "application/json" } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  return (method === "GET" ? GET : POST)(req, {
    params: Promise.resolve({ code }),
  });
};

test("emote whitelist parses all animated emotes and quick taunts and rejects arbitrary text", () => {
  assert.equal(ANIMATED_EMOTES.length, 8);
  assert.equal(QUICK_TAUNTS.length, 5);
  for (const emote of ANIMATED_EMOTES) {
    assert.ok(ALLOWED_EMOTES.has(emote.payload));
    const parsed = parseEmoteText(emote.payload);
    assert.deepEqual(parsed, { kind: "animated", meta: emote });
  }
  for (const taunt of QUICK_TAUNTS) {
    assert.ok(ALLOWED_EMOTES.has(taunt));
    assert.deepEqual(parseEmoteText(taunt), { kind: "text", text: taunt });
  }
  assert.equal(parseEmoteText("emote:hacked"), null);
  assert.equal(parseEmoteText("<script>alert(1)</script>"), null);
  assert.equal(parseEmoteText(""), null);
});

test("room emotes broadcast animated payloads with monotonic seq, reject invalid ones, and enforce cooldown", async () => {
  const host = newMatch();
  const code = host.room.code;
  const guest = joinRoom(code, "Bob")!;

  const bad = applyRoomAction({
    code,
    seatToken: host.seatToken,
    action: "emote",
    emote: "emote:nope",
  });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.status, 400);

  const seen: { from: string; text: string; seq?: number }[] = [];
  const stop = subscribeRoom(code, (snap) => {
    if (snap.lastEmote) seen.push(snap.lastEmote);
  });

  const first = applyRoomAction({
    code,
    seatToken: host.seatToken,
    action: "emote",
    emote: "emote:laugh",
  });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  assert.equal(first.room.lastEmote?.text, "emote:laugh");
  assert.equal(first.room.lastEmote?.from, "w");
  assert.equal(first.room.lastEmote?.seq, 1);

  // Opponent can emote immediately in the same millisecond without colliding or being dropped.
  const opp = applyRoomAction({
    code,
    seatToken: guest.seatToken!,
    action: "emote",
    emote: "emote:angry",
  });
  assert.equal(opp.ok, true);
  if (!opp.ok) return;
  assert.equal(opp.room.lastEmote?.seq, 2);
  assert.equal(seen.length, 2);
  assert.deepEqual(
    seen.map((e) => e.seq),
    [1, 2],
  );

  // Immediate repeat by the same player hits anti-spam cooldown (429 + retryAfterMs).
  const spam = applyRoomAction({
    code,
    seatToken: host.seatToken,
    action: "emote",
    emote: "emote:cry",
  });
  assert.equal(spam.ok, false);
  if (!spam.ok) {
    assert.equal(spam.status, 429);
    assert.ok((spam.retryAfterMs ?? 0) > 0);
  }
  stop();
});

test("shared room review endpoint is auth-gated, validates moves, is first-writer-wins, and survives rematch", async () => {
  const host = newMatch();
  const code = host.room.code;
  const guest = joinRoom(code, "Bob")!;
  const matchId = host.room.matchId;

  // Auth checks
  assert.equal((await callReview("GET", code)).status, 401);
  assert.equal(
    (
      await callReview("GET", code, {
        token: "f".repeat(48),
        query: `matchId=${matchId}&version=${REVIEW_CACHE_VERSION}`,
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await callReview("GET", "NOPE99", {
        token: host.seatToken,
        query: `matchId=${matchId}&version=${REVIEW_CACHE_VERSION}`,
      })
    ).status,
    404,
  );

  // Play Fool's Mate
  const plies = [
    [host.seatToken, "f2", "f3"],
    [guest.seatToken!, "e7", "e5"],
    [host.seatToken, "g2", "g4"],
    [guest.seatToken!, "d8", "h4"],
  ] as const;
  applyRoomMove({ code, seatToken: plies[0][0], from: plies[0][1], to: plies[0][2] });

  // Unfinished match rejects review upload
  const early = await callReview("POST", code, {
    token: host.seatToken,
    body: {
      matchId,
      version: REVIEW_CACHE_VERSION,
      pgn: getRoom(code)!.pgn,
      moves: [],
    },
  });
  assert.equal(early.status, 409);

  for (const [token, from, to] of plies.slice(1)) {
    const res = applyRoomMove({ code, seatToken: token, from, to });
    assert.equal(res.ok, true);
  }
  const finished = getRoom(code)!;
  assert.equal(finished.status, "finished");

  const canonical = analyzePgn(finished.pgn);

  // Tampered SAN rejected
  const tampered = canonical.moves.map((m, idx) =>
    idx === 0 ? { ...m, san: "e4" } : m,
  );
  assert.equal(
    (
      await callReview("POST", code, {
        token: host.seatToken,
        body: {
          matchId,
          version: REVIEW_CACHE_VERSION,
          pgn: finished.pgn,
          moves: tampered,
        },
      })
    ).status,
    400,
  );

  // First writer persists canonical review
  const saved = await callReview("POST", code, {
    token: host.seatToken,
    body: {
      matchId,
      version: REVIEW_CACHE_VERSION,
      pgn: finished.pgn,
      moves: canonical.moves,
    },
  });
  assert.equal(saved.status, 200);
  const savedBody = (await saved.json()) as { review: { moves: typeof canonical.moves } };
  assert.equal(savedBody.review.moves.length, 4);

  // Second writer submitting altered eval still receives the first writer's canonical review
  const divergent = canonical.moves.map((m, idx) =>
    idx === 0 ? { ...m, evalAfterPawns: 9.9, winProbLoss: 42 } : m,
  );
  const second = await callReview("POST", code, {
    token: guest.seatToken!,
    body: {
      matchId,
      version: REVIEW_CACHE_VERSION,
      pgn: finished.pgn,
      moves: divergent,
    },
  });
  assert.equal(second.status, 200);
  const secondBody = (await second.json()) as { review: { moves: typeof canonical.moves } };
  assert.deepEqual(secondBody.review.moves, savedBody.review.moves);

  // Public SSE snapshot must not expose stored reviews or seat tokens
  const snap = toPublicSnapshot(getRoom(code)!);
  assert.equal("reviews" in snap, false);
  assert.equal(JSON.stringify(snap).includes(host.seatToken), false);

  // Version mismatch returns null cleanly
  const oldVer = await callReview("GET", code, {
    token: guest.seatToken!,
    query: `matchId=${matchId}&version=old-version`,
  });
  assert.equal(oldVer.status, 200);
  assert.equal((await oldVer.json()).review, null);

  // Survives rematch (colors swap, matchId changes)
  applyRoomAction({ code, seatToken: host.seatToken, action: "rematch" });
  applyRoomAction({ code, seatToken: guest.seatToken!, action: "rematch" });
  const afterRematch = await callReview("GET", code, {
    token: guest.seatToken!,
    query: `matchId=${matchId}&version=${REVIEW_CACHE_VERSION}`,
  });
  assert.equal(afterRematch.status, 200);
  assert.deepEqual((await afterRematch.json()).review.moves, canonical.moves);
});

test("both player perspectives derive identical accuracy, counts, evals, and dual ratings", () => {
  assert.equal(REVIEW_DEPTH, 10);
  const pgn =
    "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 11. Nbd2 Bb7 12. Bc2 Re8 13. Nf1 Bf8";
  const moves = analyzePgn(pgn).moves;
  const whiteView = buildFullReview(moves, "w");
  const blackView = buildFullReview(moves, "b");

  assert.equal(whiteView.whiteAccuracy, blackView.whiteAccuracy);
  assert.equal(whiteView.blackAccuracy, blackView.blackAccuracy);
  assert.deepEqual(whiteView.whiteCounts, blackView.whiteCounts);
  assert.deepEqual(whiteView.blackCounts, blackView.blackCounts);
  assert.deepEqual(whiteView.whitePhases, blackView.whitePhases);
  assert.deepEqual(whiteView.blackPhases, blackView.blackPhases);
  assert.deepEqual(whiteView.evalSeries, blackView.evalSeries);

  const wRating = estimateGameRating({
    accuracy: whiteView.whiteAccuracy!,
    counts: whiteView.whiteCounts,
    moveCount: whiteView.whiteDecisions,
    result: "win",
  });
  const bRating = estimateGameRating({
    accuracy: blackView.blackAccuracy!,
    counts: blackView.blackCounts,
    moveCount: blackView.blackDecisions,
    result: "loss",
  });
  assert.equal(
    wRating,
    estimateGameRating({
      accuracy: blackView.whiteAccuracy!,
      counts: blackView.whiteCounts,
      moveCount: blackView.whiteDecisions,
      result: "win",
    }),
  );
  assert.equal(
    bRating,
    estimateGameRating({
      accuracy: whiteView.blackAccuracy!,
      counts: whiteView.blackCounts,
      moveCount: whiteView.blackDecisions,
      result: "loss",
    }),
  );
});
