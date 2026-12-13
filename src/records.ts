import { Game, replay } from "./game.ts";
export const defaults = {
  actions: 10,
  plies: 20,
  actionDisk: false,
  plyDisk: false,
};
type Settings = typeof defaults;
type Action = {
  label: string;
  flip?: boolean;
  result?: string;
  move?: string;
  ply?: number;
};
export class Records {
  actions: Action[] = [];
  plies = 0;
  settings = { ...defaults };
  game: Game;
  flip: boolean;
  constructor(game = new Game(), flip = false) {
    this.game = game;
    this.flip = flip;
  }
  configure(settings: Settings) {
    this.settings = settings;
    this.actions = this.actions.slice(-settings.actions);
    this.plies = Math.min(this.plies, settings.plies);
  }
  record(action: Action) {
    this.actions.push(action);
    if (this.actions.length > this.settings.actions) this.actions.shift();
  }
  moved() {
    this.actions = this.actions.filter((a) => a.flip !== undefined);
    this.plies = Math.min(this.plies + 1, this.settings.plies);
  }
  takeback() {
    if (!this.plies) return;
    const last = this.game.history.at(-1)!;
    this.record({
      label: "悔棋 " + last.san,
      move: last.lan,
      result: this.game.result,
      ply: this.game.history.length,
    });
    this.game = replay(this.game, this.game.history.length - 1);
    this.plies--;
  }
  undo() {
    const action = this.actions.pop();
    if (!action) return;
    if (action.flip !== undefined) {
      this.flip = action.flip;
      return;
    }
    if (action.move) {
      const move = this.game.options().find((m) => m.lan === action.move);
      if (!move) throw Error("无效记录");
      this.game.play(move);
      this.plies = Math.min(this.plies + 1, this.settings.plies);
    }
    this.game.result = action.result ?? "";
  }
  serialize() {
    const { actionDisk, plyDisk } = this.settings;
    if (!actionDisk && !plyDisk) return null;
    const g = this.game;
    return JSON.stringify({
      fen: g.history[0]?.before ?? g.board.fen(),
      moves: g.history.map((m) => m.lan),
      headers: g.board.getHeaders(),
      result: g.result,
      flip: this.flip,
      actions: actionDisk ? this.actions : [],
      plies: plyDisk ? this.plies : 0,
    });
  }
  static load(settings: Settings, raw: string | null) {
    const data = raw ? JSON.parse(raw) : null;
    const records = new Records(new Game(data?.fen), data?.flip);
    if (data) {
      for (const lan of data.moves) {
        const move = records.game.board.move(lan);
        records.game.board.undo();
        records.game.play(move);
      }
      for (const [key, value] of Object.entries(data.headers))
        if (typeof value === "string") records.game.board.setHeader(key, value);
      records.game.result = data.result;
      records.actions = settings.actionDisk ? data.actions : [];
      records.plies = settings.plyDisk
        ? Math.min(data.plies, data.moves.length)
        : 0;
    }
    records.configure(settings);
    return records;
  }
}
