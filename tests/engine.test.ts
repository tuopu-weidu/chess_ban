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
import { reviewTargets } from "../src/engine.ts";
test("review refines both sides of a swing once", () => {
  const g = new Game();
  g.play({ from: "e2", to: "e4" });
  g.play({ from: "e7", to: "e5" });
  const v = { score: 90, pv: ["d2d4"] };
  assert.deepEqual(reviewTargets(g.history, [[v], [v], [v]]), [0, 1, 2]);
  assert.deepEqual(
    reviewTargets(g.history, [
      [{ ...v, pv: ["e2e4"] }],
      [{ ...v, pv: ["e7e5"] }],
      [v],
    ]),
    [],
  );
});
