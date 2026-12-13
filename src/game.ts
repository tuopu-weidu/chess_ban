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
  repeatedMoves() {
    const repeated = new Set<string>();
    if (
      this.history.length >= 7 &&
      Array.from(this.counts.values()).some((n) => n >= 2)
    ) {
      for (const move of this.options())
        if ((this.counts.get(key(move.after)) ?? 0) >= 2)
          repeated.add(move.lan);
    }
    return repeated;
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
export function replay(source: Game, count: number) {
  const game = new Game(source.history[0]?.before ?? source.board.fen());
  for (const move of source.history.slice(0, count)) game.play(move);
  for (const key of ["White", "Black", "Event", "Site", "Date", "Round"]) {
    const value = source.board.getHeaders()[key];
    if (value) game.board.setHeader(key, value);
  }
  return game;
}
function checkVariant(name?: string) {
  if (name && !/^(normal|standard|chess)$/i.test(name))
    throw Error("仅支持标准国际象棋");
}
export function appleGame(fields: Record<string, string>) {
  checkVariant(fields.Variant);
  const moves = fields.Moves?.trim();
  const fen = fields.Position || fields.FEN || fields.Fen || fields.fen;
  if (!moves && !fen && !(fields.Variant && fields.Moves === ""))
    throw Error("缺少 Apple Chess 走法或局面");
  const game = new Game(moves ? undefined : fen);
  if (moves)
    for (const token of moves.split(/\s+/)) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(token))
        throw Error("无法解析 Apple Chess 走法");
      const m = game
        .options(token.slice(0, 2).toLowerCase() as Square)
        .find((m) => m.lan === token.toLowerCase());
      if (!m) throw Error("存档中有非法走法");
      game.play(m);
    }
  if (
    fen &&
    moves &&
    fen.trim().split(/\s+/)[0] !== game.board.fen().split(" ")[0]
  )
    throw Error("走法与存档局面不符");
  return game;
}
export function readGame(raw: string) {
  const text = raw.trim();
  if (text.startsWith("bplist")) throw Error("暂不支持二进制 plist");
  if (text.startsWith("<")) {
    if (/<!ENTITY/i.test(text)) throw Error("存档格式错误");
    const doc = new DOMParser().parseFromString(text, "application/xml");
    const dict = doc.querySelector("plist > dict");
    if (!dict || doc.querySelector("parsererror"))
      throw Error("无法读取 Apple Chess 存档");
    const fields: Record<string, string> = Object.create(null);
    for (const key of Array.from(dict.children)) {
      const value = key.nextElementSibling;
      if (key.tagName === "key" && value?.tagName === "string")
        fields[key.textContent ?? ""] = value.textContent ?? "";
    }
    return appleGame(fields);
  }
  const c = new Chess();
  c.loadPgn(text);
  const headers = c.getHeaders();
  checkVariant(headers.Variant);
  const moves = c.history({ verbose: true });
  if (!moves.length && !headers.FEN && !text.includes("[Event "))
    throw Error("未找到棋局");
  const game = new Game(moves[0]?.before ?? c.fen());
  for (const m of moves) game.play(m);
  for (const [k, v] of Object.entries(headers))
    if (v) game.board.setHeader(k, v);
  return game;
}
