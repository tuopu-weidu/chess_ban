import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
function line(g: Game, s: string) {
  for (const san of s.split(" "))
    g.play(g.options().find((m) => m.san === san)!);
}
test("initial perft and illegal moves", () => {
  const g = new Game();
  assert.equal(g.board.perft(3), 8902);
  assert.throws(() => g.play({ from: "e2", to: "e5" }));
});
test("castling through attack", () => {
  const g = new Game("4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1");
  assert.deepEqual(
    g
      .options("e1")
      .filter((m) => m.isKingsideCastle() || m.isQueensideCastle())
      .map((m) => m.to),
    ["c1"],
  );
});
test("en passant and discovered check", () => {
  const g = new Game();
  line(g, "e4 a6 e5 d5 exd6");
  assert.equal(g.board.get("d5"), undefined);
  assert.ok(
    !new Game("k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 2")
      .options("e5")
      .some((m) => m.to === "d6"),
  );
});
test("four promotions", () =>
  assert.equal(
    new Game("7k/P7/8/8/8/8/8/K7 w - - 0 1").options("a7").length,
    4,
  ));
test("mate locks game", () => {
  const g = new Game();
  line(g, "f3 e5 g4 Qh4#");
  assert.match(g.result, /黑方胜/);
  assert.throws(() => g.play({ from: "a2", to: "a3" }));
});
test("stalemate and dead material", () => {
  assert.match(new Game("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1").result, /逼和/);
  assert.match(new Game("7k/8/6K1/8/8/8/8/8 b - - 0 1").result, /子力/);
});
test("claim before third occurrence, auto on fifth", () => {
  const g = new Game();
  line(g, "Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1");
  assert.equal(g.claimReason(), "");
  assert.ok(g.claimReason(g.options().find((m) => m.san === "Ng8")));
  line(g, "Ng8");
  assert.ok(g.claimReason());
  assert.equal(g.result, "");
  line(g, "Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8");
  assert.match(g.result, /五次/);
});
test("50 vs 75 moves and mate priority", () => {
  const setup = (n: number) =>
    new Game("7k/8/5KQ1/8/8/8/8/8 w - - " + n + " 85");
  const g = setup(99);
  g.claim(g.options().find((m) => m.san === "Qh6+"));
  assert.match(g.result, /50/);
  const h = setup(149);
  line(h, "Qh6+");
  assert.match(h.result, /75/);
  const i = setup(149);
  line(i, "Qg7#");
  assert.match(i.result, /将死/);
});
test("prospective claims follow position changes", () => {
  const g = new Game();
  assert.deepEqual(g.prospectiveClaims(), []);
  line(g, "Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1");
  assert.deepEqual(
    g.prospectiveClaims().map((m) => m.san),
    ["Ng8"],
  );
  line(g, "e5");
  assert.deepEqual(g.prospectiveClaims(), []);
  assert.deepEqual(
    g.history.map((m) => m.san),
    g.board.history(),
  );
  assert.ok(
    new Game("7k/8/5KQ1/8/8/8/8/8 w - - 99 85").prospectiveClaims().length,
  );
});
