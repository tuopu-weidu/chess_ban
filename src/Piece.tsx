import { createContext, useContext, useId } from "react";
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
      "M14 12Q19 10 21 13V18Q24 21 27 18V13Q27 10 32 10Q37 10 37 13V18Q40 21 43 18V13Q45 10 50 12Q53 13 52 22Q52 27 44 30Q42 41 48 45Q51 47 48 49Q54 51 54 55Q55 59 32 59Q9 59 10 55Q10 51 16 49Q13 47 16 45Q22 41 20 30Q12 27 12 22Q11 13 14 12Z",
    lines:
      "M14 25Q32 22 50 25M20 30Q32 28 44 30M17 45Q32 42 47 45M16 49Q32 46 48 49",
    light: "M23 33L22 41M15 15V21",
  },
  n: {
    outline:
      "M16 49C16 40 32 38 32 27Q30 32 24 33L18 38C12 44 3 35 9 29Q16 21 17 18Q18 16 23 14Q20 3 27 9L30 12Q39 3 36 13C51 14 57 32 51 49Q56 51 55 55Q55 59 32 59Q9 59 10 55Q10 51 16 49Z",
    lines:
      "M16 49Q33 45 51 49M36 17Q49 23 46 43M21 22L24 20M12 32L13 31M12 38L17 35",
    light: "M33 33Q31 38 25 41M20 18L23 16",
  },
  b: {
    outline:
      "M29 14A4 4 0 1 1 35 14C52 26 49 35 40 39Q46 43 39 45Q40 48 48 49Q54 51 54 55Q55 59 32 59Q9 59 10 55Q10 51 16 49Q24 48 25 45Q18 43 24 39C15 35 12 26 29 14Z",
    lines: "M24 20L34 31M24 39Q32 37 40 39M25 45Q32 43 39 45M16 49Q32 46 48 49",
    light: "M22 29Q21 32 24 34M31 10H32",
  },
  q: {
    outline:
      "M8 19Q24 42 19 13Q30 45 32 9Q34 45 45 13Q40 42 56 19Q54 32 47 39Q44 45 48 49Q54 51 54 55Q55 59 32 59Q9 59 10 55Q10 51 16 49Q20 45 17 39Q10 32 8 19Z",
    lines: "M17 39Q32 34 47 39M18 44Q32 40 46 44M15 49Q32 46 49 49",
    light: "M19 35L16 30M22 53L30 52",
  },
  k: {
    outline:
      "M17 40C-5 19 18 14 25 23C24 10 40 10 39 23C46 14 69 19 47 40Q43 45 48 49Q54 51 54 55Q55 59 32 59Q9 59 10 55Q10 51 16 49Q21 45 17 40Z",
    lines:
      "M25 23Q30 28 32 35Q34 28 39 23M17 40Q32 34 47 40M19 44Q32 40 45 44M16 49Q32 46 48 49",
    light: "M14 29Q12 23 18 23M21 53L29 52",
  },
} satisfies Record<
  PieceSymbol,
  { outline: string; lines: string; light: string }
>;

export const PieceImages = createContext<Record<string, string> | undefined>(
  undefined,
);
export function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  const id = useId();
  const images = useContext(PieceImages);
  if (images)
    return (
      <svg className="piece" viewBox="0 0 45 45" aria-hidden="true">
        <image
          width="45"
          height="45"
          href={images[color + type.toUpperCase()]}
        />
      </svg>
    );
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
