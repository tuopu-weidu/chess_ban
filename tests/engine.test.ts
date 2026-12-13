import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { grade, describe } from "../src/engine.ts";
test("grades use mover perspective and candidate gap", () => {
  const g = new Game(),
    move = g.options("e2").find((m) => m.to === "e4")!;
  const best = { score: 20, pv: ["e2e4", "e7e5"] };
  assert.equal(grade(move, [best, { score: -200, pv: [] }], []), "!!");
  assert.equal(
    grade(move, [{ score: 40, pv: ["d2d4"] }], [{ score: 210, pv: [] }]),
    "??",
  );
  assert.match(describe(g.board.fen(), best), /e4 e5/);
});
