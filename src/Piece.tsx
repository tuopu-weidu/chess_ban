import type { Color, PieceSymbol } from "chess.js";
export const names = { k: "王", q: "后", r: "车", b: "象", n: "马", p: "兵" };
const pieces = {
  p: {
    outline:
      "M12 56C12 48 16 43 24 39C17 33 20 25 26 22A8 8 0 1 1 38 22C44 25 47 33 40 39C48 43 52 48 52 56Z",
    lines: "M24 39Q32 37 40 39",
  },
  r: {
    outline:
      "M12 11H20V18H27V11H37V18H44V11H52V25L45 30V44L50 48V51H54V57H10V51H14V48L19 44V30L12 25Z",
    lines: "M14 25H50M20 30H44M20 44H44M16 48H48M14 51H50",
  },
  n: {
    outline:
      "M12 57C12 42 31 40 32 26C29 31 23 30 19 36C16 41 11 40 8 36L6 32L17 17L22 14L21 6Q27 7 30 12L36 6L37 13C52 17 57 36 55 57Z",
    lines:
      "M35 15C47 20 50 36 49 52M17 52H48M10 35L14 34M23 19L20 22M12 31L13 30",
  },
  b: {
    outline:
      "M29 14A4 4 0 1 1 35 14C50 24 51 33 41 40L44 45L38 47C42 53 49 48 55 51L57 56C47 54 41 61 32 54C23 61 17 54 7 56L9 51C15 48 22 53 26 47L20 45L23 40C13 33 14 24 29 14Z",
    lines: "M25 19L34 30M23 40Q32 37 41 40M26 47Q32 45 38 47M32 47V54",
  },
  q: {
    outline:
      "M8 19L21 33L19 13L28 30L32 9L36 30L45 13L43 33L56 19L48 41Q45 46 51 52L52 56Q32 60 12 56L13 52Q19 46 16 41Z",
    lines: "M16 40Q32 34 48 40M17 45Q32 40 47 45M14 52Q32 47 50 52",
  },
  k: {
    outline:
      "M16 42C-4 22 15 15 25 24Q24 17 32 14Q40 17 39 24C49 15 68 22 48 42L49 54Q32 61 15 54Z",
    lines:
      "M25 24Q30 28 32 36Q34 28 39 24M32 16V35M16 42Q32 35 48 42M17 48Q32 41 47 48M17 54Q32 47 47 54",
  },
} satisfies Record<PieceSymbol, { outline: string; lines: string }>;

export function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  const ink = "#141516";
  const { outline, lines } = pieces[type];
  return (
    <svg
      className="piece"
      viewBox="0 0 64 64"
      aria-hidden="true"
      fill={color === "w" ? "#fff" : ink}
      stroke={ink}
      strokeWidth="2.25"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {type === "k" && <path d="M32 4V15M26.5 9H37.5" strokeWidth="3" />}
      <path d={outline} />
      {type === "q" &&
        [
          [8, 18],
          [19, 12],
          [32, 9],
          [45, 12],
          [56, 18],
        ].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.25" />)}
      <path
        d={lines}
        fill="none"
        stroke={color === "w" ? ink : "#fff"}
        strokeWidth={type === "b" ? 2.4 : 2}
      />
    </svg>
  );
}
