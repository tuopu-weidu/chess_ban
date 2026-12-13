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
    const dx = a.left - b.left,
      dy = a.top - b.top;
    const duration = Math.min(210, 130 + Math.hypot(dx, dy) * 0.14);
    piece.animate(
      [
        {
          transform: settle ? "scale(1.045)" : `translate(${dx}px,${dy}px)`,
          zIndex: 3,
        },
        { transform: "none", zIndex: 3 },
      ],
      {
        duration: settle ? 95 : duration,
        easing: "cubic-bezier(.22,.68,.24,1)",
      },
    );
  }
  slide(move.from, move.to, dropped);
  const rank = move.from[1];
  if (move.isKingsideCastle()) slide("h" + rank, "f" + rank);
  if (move.isQueensideCastle()) slide("a" + rank, "d" + rank);
}
