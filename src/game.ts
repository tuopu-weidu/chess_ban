import { Chess, type Square, type Move } from "chess.js";
export const side = { w: "白方", b: "黑方" };
const key = (fen: string) => fen.split(" ").slice(0, 4).join(" ");
export class Game {
  readonly board: Chess;
  readonly history: Move[] = [];
  private claims?: Move[];
  private counts = new Map<string, number>();
  result = "";
  constructor(fen?: string) {
    this.board = new Chess(fen);
    this.record();
  }
  private record() {
    const c = this.board,
      k = key(c.fen()),
      n = (this.counts.get(k) ?? 0) + 1;
    this.counts.set(k, n);
    if (c.isCheckmate())
      this.result = (c.turn() === "w" ? "黑方" : "白方") + "胜 · 将死";
    else if (c.isStalemate()) this.result = "和棋 · 逼和";
    else if (c.isInsufficientMaterial()) this.result = "和棋 · 子力不足";
    else if (n >= 5) this.result = "和棋 · 五次重复";
    else if (Number(c.fen().split(" ")[4]) >= 150)
      this.result = "和棋 · 75 回合";
  }
  options(from?: Square) {
    return this.result
      ? []
      : this.board.moves({ verbose: true, ...(from ? { square: from } : {}) });
  }
  play(move: Pick<Move, "from" | "to" | "promotion">) {
    if (this.result) throw Error("Game over");
    this.history.push(this.board.move(move));
    this.claims = undefined;
    this.record();
  }
  prospectiveClaims() {
    if (this.result || this.claimReason()) return [];
    // Only a position seen twice or a halfmove clock of 99 can qualify next ply.
    if (
      Number(this.board.fen().split(" ")[4]) < 99 &&
      !Array.from(this.counts.values()).some((n) => n >= 2)
    )
      return [];
    return (this.claims ??= this.options().filter((m) => this.claimReason(m)));
  }
  claimReason(intended?: Move) {
    if (this.result) return "";
    const fen = intended?.after ?? this.board.fen();
    if ((this.counts.get(key(fen)) ?? 0) + (intended ? 1 : 0) >= 3)
      return "三次重复";
    return Number(fen.split(" ")[4]) >= 100 ? "50 回合" : "";
  }
  claim(intended?: Move) {
    if (
      intended &&
      !this.options().some(
        (m) => m.lan === intended.lan && m.after === intended.after,
      )
    )
      return;
    const reason = this.claimReason(intended);
    if (reason) this.result = "和棋 · " + reason;
  }
}
