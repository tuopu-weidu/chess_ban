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
    const distance = Math.hypot(dx, dy);
    const duration = settle ? 160 : Math.min(320, 192 + distance * 0.24);
    const frames: Keyframe[] = [];
    // Sample a minimum-jerk trajectory. Its derivative controls exposure blur.
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const remaining = (1 - t) ** 3 * (1 + 3 * t + 6 * t * t);
      const speed = 30 * t * t * (1 - t) ** 2;
      const blur = settle
        ? 0
        : Math.min(2.8, ((speed * distance) / duration) * 1.15);
      const lift = settle ? 0 : Math.sin(Math.PI * t);
      const scale = settle
        ? 1 + 0.08 * Math.cos(8 * t) * Math.exp(-5 * t) * (1 - t)
        : 1 + 0.055 * lift;
      const x = settle ? 0 : dx * remaining;
      const y = settle
        ? 0
        : dy * remaining - lift * (move.piece === "n" ? a.height * 0.22 : 4);
      frames.push({
        offset: t * (settle ? 1 : 0.81),
        zIndex: 3,
        transform: `translate(${x}px,${y}px) scale(${scale})`,
        filter: `blur(${blur}px) drop-shadow(0 ${6 * lift}px ${4 * lift}px rgba(12,30,24,${0.27 * lift}))`,
      });
    }
    if (!settle)
      frames.push(
        {
          offset: 0.88,
          zIndex: 3,
          transform: "scale(1.026,.966)",
          filter: "none",
          easing: "cubic-bezier(.2,.8,.3,1.5)",
        },
        { offset: 1, zIndex: 3, transform: "none", filter: "none" },
      );
    piece.animate(frames, { duration });
  }
  slide(move.from, move.to, dropped);
  const rank = move.from[1];
  if (move.isKingsideCastle()) slide("h" + rank, "f" + rank);
  if (move.isQueensideCastle()) slide("a" + rank, "d" + rank);
}
