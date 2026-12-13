import type { Game } from "./game.ts";
declare global {
  interface Window {
    pgnFiles?: {
      guard: (text: string, mode: string) => boolean;
      protect: (file: File) => void;
    };
  }
}
export function notation(g: Game) {
  const result = !g.result
    ? "*"
    : g.result.startsWith("白")
      ? "1-0"
      : g.result.startsWith("黑")
        ? "0-1"
        : "1/2-1/2";
  g.board.setHeader("Result", result);
  return g.board.pgn();
}
