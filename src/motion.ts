import type { Move } from "chess.js";

export function animateMove(move: Move, dropped: boolean) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  function slide(from: string, to: string, settle = false) {
    const square = (name: string) =>
      document.querySelector<HTMLElement>(`[data-square="${name}"]`);
    const start = square(from),
      end = square(to),
      piece = end?.querySelector("svg");
    if (!start || !end || !piece) return;
    const a = start.getBoundingClientRect(),
      b = end.getBoundingClientRect();
    const offset = settle
      ? "scale(1.07)"
      : `translate(${a.left - b.left}px,${a.top - b.top}px)`;
    piece.animate(
      [
        { transform: offset, zIndex: 3 },
        { transform: "none", zIndex: 3 },
      ],
      { duration: settle ? 105 : 175, easing: "cubic-bezier(.2,.7,.25,1)" },
    );
  }
  slide(move.from, move.to, dropped);
  const rank = move.from[1];
  if (move.isKingsideCastle()) slide("h" + rank, "f" + rank);
  if (move.isQueensideCastle()) slide("a" + rank, "d" + rank);
}
