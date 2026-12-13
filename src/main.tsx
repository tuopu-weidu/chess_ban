import { useThemes } from "./themes.tsx";
import { useState, useReducer, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowDownUp,
  Volume2,
  VolumeX,
  Plus,
  Flag,
  Handshake,
  ScrollText,
  Download,
  Infinity as Unlimited,
  Users,
  Check,
  X,
} from "lucide-react";
import type { Square, Move, Color } from "chess.js";
import { Game, side } from "./game.ts";
import { PieceImages, Piece, names } from "./Piece.tsx";
import "./style.css";

import {
  defaultVolume,
  masterVolume,
  setMasterVolume,
  sound,
  stopSound,
} from "./audio.ts";
import { Sounds } from "./Sounds.tsx";
document.documentElement.dataset.material =
  new URLSearchParams(location.search).get("material") ?? "solid";
const desktop = new URLSearchParams(location.search).get("desktop");
import { useLayoutEffect } from "react";
import { animateMove } from "./motion.ts";
function App() {
  const [volume, showVolume] = useState(masterVolume);
  function changeVolume(value: number) {
    setMasterVolume(value);
    showVolume(value);
    if (value > 0 && !audio) {
      localStorage.setItem("audio", "on");
      setAudio(true);
    }
  }
  const [audio, setAudio] = useState(
    () => localStorage.getItem("audio") !== "off",
  );
  const themes = useThemes();
  const [g, reset] = useState(() => new Game());
  const [, refresh] = useReducer((n) => n + 1, 0);
  const [flip, rotate] = useState(false);
  const [selected, select] = useState<Square>();
  const [promos, promote] = useState<Move[]>([]);
  const [action, ask] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const c = g.board,
    turn = c.turn(),
    history = g.history,
    last = history.at(-1);
  const moves = selected ? g.options(selected) : [];
  const intended = g.prospectiveClaims();
  const modal = promos.length ? "选择升变棋子" : action;
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [history.length]);
  function close() {
    promote([]);
    ask("");
  }
  function finish(event?: Move | "start") {
    if (audio)
      sound(event === "start" ? "start" : g.result ? "end" : (event ?? "end"));
    select(undefined);
    close();
    refresh();
  }
  const dropped = useRef(false);
  useLayoutEffect(() => {
    if (last) animateMove(last, dropped.current);
    dropped.current = false;
  }, [last]);
  function play(m: Move, fromDrag = false) {
    dropped.current = fromDrag;
    g.play(m);
    finish(m);
  }
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    svg: SVGSVGElement;
    moving: boolean;
  } | null>(null);
  const ignoreClick = useRef(false);
  function stopDrag() {
    const d = drag.current;
    if (!d) return;
    d.svg.style.removeProperty("transform");
    d.svg.classList.remove("moving");
    drag.current = null;
  }
  useEffect(() => {
    window.addEventListener("blur", stopDrag);
    return () => window.removeEventListener("blur", stopDrag);
  }, []);
  function choose(s: Square, fromDrag = false) {
    if (g.result) return;
    const list = moves.filter((m) => m.to === s);
    if (list.length > 1) promote(list);
    else if (list.length) play(list[0], fromDrag);
    else select(selected !== s && c.get(s)?.color === turn ? s : undefined);
  }
  function confirm() {
    if (action === "重新开局？") reset(new Game());
    if (action === "确认认输？")
      g.result = (turn === "w" ? "黑方" : "白方") + "胜 · 认输";
    if (action === "双方同意和棋？") g.result = "和棋 · 协议";
    finish(action === "重新开局？" ? "start" : undefined);
  }
  function save() {
    const result = !g.result
      ? "*"
      : g.result.startsWith("白")
        ? "1-0"
        : g.result.startsWith("黑")
          ? "0-1"
          : "1/2-1/2";
    c.setHeader("Result", result);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([c.pgn()]));
    a.download = "ChessBan.pgn";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function player(color: Color) {
    const active = !g.result && color === turn;
    return (
      <div className="player">
        <Piece color={color} type="k" />
        {side[color]}
        {active && <i />}
        <div className="captures">
          {history
            .filter((m) => m.color === color && m.captured)
            .map((m, i) => (
              <Piece
                key={i}
                color={color === "w" ? "b" : "w"}
                type={m.captured!}
              />
            ))}
        </div>
        <Unlimited size={21} />
      </div>
    );
  }
  const squares = c
    .board()
    .flat()
    .map((piece, i) => ({
      piece,
      s: (String.fromCharCode(97 + (i % 8)) +
        (8 - Math.floor(i / 8))) as Square,
    }));
  return (
    <PieceImages.Provider value={themes.images}>
      {themes.dialog}
      <header data-desktop={desktop ?? undefined}>
        <strong>
          <img
            className="mark"
            src="./chess-ban.svg"
            alt=""
            draggable={false}
          />
          Chess Ban
        </strong>
        <span>
          <Users />
          本地双人
        </span>
        {themes.button}
        <button
          popoverTarget="volume-panel"
          className="volume-trigger"
          title="音量"
          aria-label="音量"
        >
          {audio && volume ? <Volume2 /> : <VolumeX />}
        </button>
        <div id="volume-panel" popover="auto">
          <div className="volume">
            <button
              aria-label="对局音效"
              aria-pressed={audio && volume > 0}
              title={audio && volume ? "静音" : "取消静音"}
              onClick={() => {
                const enable = !audio || !volume;
                if (enable && !volume) changeVolume(defaultVolume);
                localStorage.setItem("audio", enable ? "on" : "off");
                setAudio(enable);
                if (enable) sound("start");
                else stopSound();
              }}
            >
              {audio && volume ? <Volume2 /> : <VolumeX />}
            </button>
            <input
              aria-label="总音量"
              type="range"
              min="0"
              max="100"
              value={volume}
              aria-valuetext={volume + "%"}
              onChange={(e) => changeVolume(e.target.valueAsNumber)}
            />
            <div>{volume}%</div>
          </div>
        </div>
        <Sounds />
        <button title="翻转棋盘" onClick={() => rotate(!flip)}>
          <ArrowDownUp />
        </button>
        <button className="primary" onClick={() => ask("重新开局？")}>
          <Plus />
          新对局
        </button>
      </header>
      <main>
        <section>
          {player(flip ? "w" : "b")}
          <div className="board" key={String(flip)}>
            {(flip ? squares.reverse() : squares).map(({ piece: p, s }, i) => {
              const target = moves.some((m) => m.to === s);
              const check = p?.type === "k" && p.color === turn && c.inCheck();
              return (
                <button
                  key={s}
                  aria-label={s + (p ? side[p.color] + names[p.type] : "")}
                  data-square={s}
                  className={[
                    ((i % 8) + Math.floor(i / 8)) % 2 ? "dark" : "",
                    selected === s
                      ? "selected"
                      : last && (s === last.from || s === last.to)
                        ? "last"
                        : "",
                    check ? "check" : "",
                    target ? (p ? "capture" : "target") : "",
                  ].join(" ")}
                  data-movable={!!p && p.color === turn && !g.result}
                  onPointerDown={(e) => {
                    if (!e.isPrimary || e.button !== 0) return;
                    ignoreClick.current = false;
                    if (!p || p.color !== turn || g.result) return;
                    const svg = e.currentTarget.querySelector("svg")!;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    drag.current = {
                      id: e.pointerId,
                      x: e.clientX,
                      y: e.clientY,
                      svg,
                      moving: false,
                    };
                  }}
                  onPointerMove={(e) => {
                    const d = drag.current;
                    if (!d || d.id !== e.pointerId) return;
                    if (!d.moving) {
                      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5)
                        return;
                      d.moving = true;
                      d.svg
                        .getAnimations()
                        .forEach((animation) => animation.cancel());
                      ignoreClick.current = true;
                      select(s);
                      d.svg.classList.add("moving");
                    }
                    const box = e.currentTarget.getBoundingClientRect();
                    d.svg.style.transform = `translate(${e.clientX - box.left - box.width / 2}px,${e.clientY - box.top - box.height / 2}px)`;
                  }}
                  onPointerUp={(e) => {
                    const d = drag.current;
                    if (!d || d.id !== e.pointerId) return;
                    stopDrag();
                    if (!d.moving) return;
                    const to = document
                      .elementFromPoint(e.clientX, e.clientY)
                      ?.closest<HTMLElement>("[data-square]")?.dataset
                      .square as Square | undefined;
                    if (to && moves.some((m) => m.to === to)) choose(to, true);
                    else select(undefined);
                  }}
                  onLostPointerCapture={(e) => {
                    if (drag.current?.id === e.pointerId) stopDrag();
                  }}
                  onClick={(e) => {
                    if (!ignoreClick.current || !e.detail) choose(s);
                  }}
                >
                  {i % 8 === 0 && <small>{s[1]}</small>}
                  {i >= 56 && <b>{s[0]}</b>}
                  {p && <Piece {...p} />}
                </button>
              );
            })}
          </div>
          {player(flip ? "b" : "w")}
        </section>
        <aside>
          <div className="status" role="status">
            <div className="round">
              {g.result
                ? "对局结束"
                : `第 ${Math.floor(history.length / 2) + 1} 回合`}
            </div>
            {!g.result && <i className={"turn " + turn} />}
            {g.result || side[turn] + "走棋" + (c.inCheck() ? " · 将军" : "")}
          </div>
          <div className="heading">
            <ScrollText />
            棋谱
            <button title="导出 PGN" disabled={!last} onClick={save}>
              <Download />
            </button>
          </div>
          <div className="cols">
            <span>回合</span>
            <span>白方</span>
            <span>黑方</span>
          </div>
          <div className="log" ref={log}>
            {!last && (
              <div className="empty">
                <Piece type="n" color="b" />
                等待白方开局
              </div>
            )}
            {history.map((m, i) =>
              i % 2 ? null : (
                <div key={i} className="row">
                  <span>{1 + i / 2}</span>
                  <span className={i === history.length - 1 ? "current" : ""}>
                    {m.san}
                  </span>
                  <span
                    className={i + 1 === history.length - 1 ? "current" : ""}
                  >
                    {history[i + 1]?.san}
                  </span>
                </div>
              ),
            )}
          </div>
          {g.claimReason() ? (
            <button
              onClick={() => {
                g.claim();
                finish();
              }}
            >
              申请和棋 · {g.claimReason()}
            </button>
          ) : (
            intended.length > 0 && (
              <button onClick={() => ask("凭预定走法申请和棋")}>
                申请和棋
              </button>
            )
          )}
          <footer>
            <button
              disabled={!!g.result || history.length < 2}
              onClick={() => ask("双方同意和棋？")}
            >
              <Handshake />
              议和
            </button>
            <button disabled={!!g.result} onClick={() => ask("确认认输？")}>
              <Flag />
              认输
            </button>
          </footer>
        </aside>
      </main>
      <dialog ref={dialog} onCancel={close}>
        <div className="heading">
          {modal}
          <button title="取消" onClick={close}>
            <X />
          </button>
        </div>
        <div className="choices">
          {promos.length ? (
            promos.map((m) => (
              <button
                key={m.san}
                title={names[m.promotion!]}
                onClick={() => play(m)}
              >
                <Piece type={m.promotion!} color={turn} />
              </button>
            ))
          ) : action.startsWith("凭") ? (
            intended.map((m) => (
              <button
                key={m.san}
                onClick={() => {
                  g.claim(m);
                  finish();
                }}
              >
                {m.san}
              </button>
            ))
          ) : (
            <>
              <button onClick={close}>取消</button>
              <button className="primary" onClick={confirm}>
                <Check />
                确认
              </button>
            </>
          )}
        </div>
      </dialog>
    </PieceImages.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
