import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { pickMove } from "../src/bot.ts";
test("avoid a third occurrence only when the alternative holds", () => {
  const g = new Game();
  for (const san of "Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1".split(" "))
    g.play(g.options().find((m) => m.san === san)!);
  const repeats = g.repeatedMoves();
  assert.ok(repeats.has("f6g8"));
  const result = {
    best: "f6g8",
    lines: [
      { move: "f6g8", score: 0 },
      { move: "e7e5", score: 1 },
    ],
  };
  assert.equal(pickMove(result, repeats), "e7e5");
  result.lines[1].score = -80;
  assert.equal(pickMove(result, repeats), "f6g8");
});
