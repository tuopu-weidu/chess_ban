import type { Color, PieceSymbol } from "chess.js";
export const names = { k: "王", q: "后", r: "车", b: "象", n: "马", p: "兵" };
const shapes = {
  p: "M19 40Q20 34 26 29C16 21 22 10 32 10S48 21 38 29Q44 34 45 40L40 41Q40 46 47 51H17Q24 46 24 41Z",
  r: "M15 9H22V16H28V9H36V16H42V9H49V23L43 28L44 43L49 51H15L20 43L21 28L15 23Z",
  n: "M15 51C17 39 33 37 33 25L22 33L17 37L10 31L22 14L21 6L30 11L35 6L36 12Q52 17 50 51Z",
  b: "M15 51Q26 45 25 38Q7 28 29 12A4 4 0 1 1 35 12Q57 28 39 38Q38 45 49 51Z",
  k: "M30 16V11H25V7H30V3H34V7H39V11H34V16Q41 18 40 24C53 15 60 32 45 41V51H19V41C4 32 11 15 24 24Q23 18 30 16Z",
  q: "M18 42L10 20L23 31L21 14L29 28L32 10L36 28L44 14L41 31L54 20L46 42L48 51H16Z",
};
const detail = {
  p: "M24 40H40",
  r: "M18 23H46M21 28H43M20 43H44",
  n: "M23 20L25 19M16 30L17 29M37 19Q45 27 44 42",
  b: "M23 36H41M28 40H36M27 19L33 27",
  k: "M24 24L32 36L40 24M19 41Q32 36 45 41M20 46Q32 42 44 46",
  q: "M18 41Q32 36 46 41M19 46Q32 41 45 46",
};
export function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  const white = color === "w";
  return (
    <svg
      className="piece"
      viewBox="0 0 64 64"
      aria-hidden="true"
      fill={white ? "#fffdf3" : "#25282d"}
      stroke="#15181d"
      strokeWidth="2.3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={shapes[type]} />
      {type === "q" &&
        [
          [10, 19],
          [21, 14],
          [32, 10],
          [44, 14],
          [54, 19],
        ].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.4" />)}
      <path d="M16 50H48L52 56V58H12V56Z" />
      <path
        d={detail[type] + " M18 51H46"}
        stroke={white ? "#25282d" : "#e2e6e5"}
        strokeWidth="1.9"
        fill="none"
      />
    </svg>
  );
}
