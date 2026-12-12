import { useId } from "react";
import type { Color, PieceSymbol } from "chess.js";
export const names = { k: "王", q: "后", r: "车", b: "象", n: "马", p: "兵" };
const pieces = {
  p: {
    outline:
      "M15 56V53Q15 49 21 47Q26 42 26 34Q19 32 24 28L27 27A9 9 0 1 1 37 27L40 28Q45 32 38 34Q38 42 43 47Q49 49 49 53V56Z",
    lines: "M25 33H39M21 47H43",
    light: "M26 19Q26 15 30 14M29 37L28 42",
  },
  r: {
    outline:
      "M12 12H21V19H28V12H36V19H43V12H52V25L45 30Q44 38 47 45L50 48V51Q54 51 54 57H10Q10 51 14 51V48L17 45Q20 38 19 30L12 25Z",
    lines: "M13 25H51M20 30H44M18 45H46M15 51H49",
    light: "M23 33L22 41M15 15V21",
  },
  n: {
    outline:
      "M11 57Q11 52 16 50C17 41 31 38 32 28Q29 32 24 32L17 39Q14 41 11 38L7 34Q6 32 9 29L17 19Q17 16 23 14L22 6Q27 7 30 12L36 7L36 12Q49 14 54 30L51 29Q56 37 53 50Q56 51 56 57Z",
    lines: "M16 50H52M36 17Q48 23 47 44M21 22L24 20M12 32L13 31M12 38L17 35",
    light: "M33 33Q31 38 25 41M20 18L23 16",
  },
  b: {
    outline:
      "M29 14A4 4 0 1 1 35 14C49 26 50 32 40 39Q45 43 39 45L45 49Q52 49 52 57H12Q12 49 19 49L25 45Q19 43 24 39C14 32 15 26 29 14Z",
    lines: "M24 20L34 31M24 39Q32 37 40 39M25 45H39M19 49H45",
    light: "M22 29Q21 32 24 34M31 10H32",
  },
  q: {
    outline:
      "M8 19L22 32L19 13L28 29L32 9L36 29L45 13L42 32L56 19L47 39Q43 44 49 49Q54 51 53 57H11Q10 51 15 49Q21 44 17 39Z",
    lines: "M17 39Q32 34 47 39M18 44Q32 40 46 44M15 49Q32 46 49 49",
    light: "M19 35L16 30M22 53L30 52",
  },
  k: {
    outline:
      "M17 40C-3 21 16 14 25 23Q25 16 32 14Q39 16 39 23C48 14 67 21 47 40Q43 44 48 49Q54 51 54 57H10Q10 51 16 49Q21 44 17 40Z",
    lines:
      "M25 23Q30 28 32 35Q34 28 39 23M17 40Q32 34 47 40M19 44Q32 40 45 44M16 49Q32 46 48 49",
    light: "M14 29Q12 23 18 23M21 53L29 52",
  },
} satisfies Record<
  PieceSymbol,
  { outline: string; lines: string; light: string }
>;

export function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  const id = useId();
  const white = color === "w";
  const ink = "#14191e";
  const { outline, lines, light } = pieces[type];
  return (
    <svg
      className="piece"
      viewBox="0 0 64 64"
      aria-hidden="true"
      fill={`url(#${id})`}
      stroke={ink}
      strokeWidth="2.3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <linearGradient id={id} x2="95%" y2="35%">
          <stop stopColor={white ? "#fffdf4" : "#242b32"} />
          <stop offset=".34" stopColor={white ? "#ffffff" : "#404952"} />
          <stop offset=".82" stopColor={white ? "#f4f0e6" : "#171b21"} />
          <stop offset="1" stopColor={white ? "#ccc9be" : "#252a31"} />
        </linearGradient>
      </defs>
      {type === "k" && <path d="M32 4V15M26.5 9H37.5" strokeWidth="3.4" />}
      <path d={outline} />
      {type === "q" &&
        [
          [8, 18],
          [19, 12],
          [32, 9],
          [45, 12],
          [56, 18],
        ].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.2" />)}
      <path
        d={lines}
        fill="none"
        stroke={white ? ink : "#dce1e1"}
        strokeWidth={type === "b" ? 2.3 : 1.9}
      />
      <path d={light} fill="none" stroke="white" opacity={white ? 1 : 0.36} />
    </svg>
  );
}
