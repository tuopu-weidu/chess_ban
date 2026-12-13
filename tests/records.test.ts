import test from "node:test";
import assert from "node:assert/strict";
import { Records, defaults } from "../src/records.ts";
function sample() {
  const r = new Records();
  for (const san of ["e4", "e5", "Nf3"]) {
    r.game.play(r.game.options().find((m) => m.san === san)!);
    r.moved();
  }
  return r;
}
test("undo result, takeback and restore independently", () => {
  const r = sample(),
    fen = r.game.board.fen();
  r.record({ label: "认输" });
  r.game.result = "黑方胜 · 认输";
  r.undo();
  assert.equal(r.game.result, "");
  assert.equal(r.plies, 3);
  r.takeback();
  r.takeback();
  r.undo();
  r.undo();
  assert.equal(r.game.board.fen(), fen);
  assert.equal(r.plies, 3);
});
test("independent limits and disk restoration", () => {
  const r = sample();
  assert.equal(r.serialize(), null);
  r.configure({ ...defaults, actions: 1, plies: 2, plyDisk: true });
  r.record({ label: "翻转", flip: false });
  r.record({ label: "协议和棋" });
  assert.equal(r.actions.length, 1);
  const saved = Records.load(r.settings, r.serialize());
  assert.equal(saved.actions.length, 0);
  assert.equal(saved.plies, 2);
  saved.takeback();
  saved.takeback();
  saved.takeback();
  assert.equal(saved.game.history.length, 1);
  saved.configure({ ...defaults, actionDisk: true });
  const restored = Records.load(saved.settings, saved.serialize());
  assert.equal(restored.plies, 0);
  restored.undo();
  assert.equal(restored.game.history.length, 2);
  restored.moved();
  assert.equal(restored.actions.length, 0);
});
