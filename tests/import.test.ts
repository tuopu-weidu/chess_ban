import test from "node:test";
import assert from "node:assert/strict";
import { appleGame, readGame, replay } from "../src/game.ts";
test("branch keeps original mainline intact", () => {
  const g = readGame("1. e4 {book} e5 (1... c5) 2. Nf3 *");
  const fork = replay(g, 1);
  fork.play({ from: "c7", to: "c5" });
  assert.deepEqual(g.board.history(), ["e4", "e5", "Nf3"]);
  assert.deepEqual(fork.board.history(), ["e4", "c5"]);
});
test("Apple coordinates, FEN and invalid games", () => {
  assert.equal(
    appleGame({ Variant: "normal", Moves: "e2e4\ne7e5\n" }).history.length,
    2,
  );
  assert.equal(
    appleGame({ Position: "7k/8/5KQ1/8/8/8/8/8 b - - 0 18" }).board.turn(),
    "b",
  );
  assert.throws(() => appleGame({ Variant: "suicide", Moves: "e2e4" }));
  assert.throws(() => appleGame({ Moves: "e2e6" }));
  assert.throws(() => readGame("bad game"));
});
test("branch preserves repetition", () => {
  const g = readGame("1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 *");
  assert.equal(replay(g, 8).claimReason(), "三次重复");
});
