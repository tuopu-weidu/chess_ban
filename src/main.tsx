import { Choice } from "./Choice.tsx";
import { botTurn, levels } from "./bot.ts";

import { Records, defaults } from "./records.ts";
import { Undo2, StepBack, Settings } from "lucide-react";
import { analyse, describe } from "./engine.ts";
import { Lightbulb } from "lucide-react";
import { Analysis, Arrows, type Arrow, useMarks } from "./Analysis.tsx";
import { notation } from "./save.ts";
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
  Upload,
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  Play,
  Infinity as Unlimited,
  Check,
  X,
} from "lucide-react";
import type { Square, Move, Color } from "chess.js";
import { Game, side, readGame, replay } from "./game.ts";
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
  const [records] = useState(() => {
    try {
      return Records.load(
        {
          ...defaults,
          ...JSON.parse(localStorage.getItem("recordSettings") || "{}"),
        },
        localStorage.getItem("recordSession"),
      );
    } catch {
      return new Records();
    }
  });
  const live = records.game;
  const preferences = useRef<HTMLDialogElement>(null);
  function persist() {
    try {
      localStorage.setItem("recordSettings", JSON.stringify(records.settings));
      const raw = records.serialize();
      if (raw) localStorage.setItem("recordSession", raw);
      else localStorage.removeItem("recordSession");
    } catch {
      report("磁盘记录保存失败，当前记录仍在内存中");
    }
  }
  function back(take: boolean) {
    const flipOnly = !take && records.actions.at(-1)?.flip !== undefined;
    if (take) pauseBot(true);
    if (take) records.takeback();
    else records.undo();
    if (flipOnly) rotate(records.flip);
    else dirty.current = true;
    dismiss();
    select(undefined);
    close();
    persist();
    refresh();
  }
  const [review, setReview] = useState<{
    source: Game;
    position: Game;
    name: string;
  }>();
  const [arrows, draw] = useState<Arrow[]>([]);
  const [lesson, teach] = useState<Game>();
  const [manual, seek] = useState(0);
  const studying = !!review && lesson === review.source;
  const g = review?.position ?? live;
  const dirty = useRef(false);
  function guard() {
    if (!dirty.current) return true;
    return (
      window.pgnFiles?.guard(notation(live), "guard") ??
      window.confirm("放弃未保存的棋局？")
    );
  }
  useLayoutEffect(() => {
    function unload(e: BeforeUnloadEvent) {
      if (!guard()) {
        e.preventDefault();
        e.returnValue = false;
      }
    }
    window.addEventListener("beforeunload", unload);
    return () => window.removeEventListener("beforeunload", unload);
  }, [live]);
  function replaceGame(next: Game) {
    if (!guard()) return false;
    dirty.current = false;
    window.pgnFiles?.guard("", "reset");
    pauseBot(false);
    setStarted(false);
    records.game = next;
    records.plies = 0;
    records.actions = [];
    persist();
    refresh();
    setReview(undefined);
    select(undefined);
    return true;
  }
  const file = useRef<HTMLInputElement>(null);
  const [error, report] = useState("");
  const marks = useMarks(review?.source ?? live, !!review);
  const line = review?.source.history ?? g.history;
  const offset = line[0]?.color === "b" ? 1 : 0;
  const first = Number((line[0]?.before ?? g.board.fen()).split(" ")[5]);
  const ply = g.history.length;
  function jump(n: number) {
    seek((k) => k + 1);
    step(n);
  }
  function step(n: number) {
    if (review) setReview({ ...review, position: replay(review.source, n) });
  }
  const importId = useRef(0);
  async function openGame(input: File) {
    const id = ++importId.current;
    try {
      if (input.size > 1024 * 1024) throw Error("棋谱超过 1 MiB");
      const bytes = new Uint8Array(await input.arrayBuffer());
      const decoder = new TextDecoder();
      const binary = decoder.decode(bytes.subarray(0, 8)) === "bplist00";
      const text =
        binary && window.macBoard
          ? await window.macBoard.decodePlist(bytes)
          : decoder.decode(bytes);
      if (id !== importId.current) return;
      if (text === null) throw Error("无法读取 Apple Chess 存档");
      const source = readGame(text);
      if (window.pgnFiles && !window.pgnFiles.protect(input))
        throw Error("无法保护原棋谱");
      teach(undefined);
      dismiss();
      select(undefined);
      report("");
      setReview({ source, position: source, name: input.name });
    } catch (e) {
      if (id === importId.current)
        report("导入失败 · " + (e as Error).message.slice(0, 90));
    }
  }
  const [, refresh] = useReducer((n) => n + 1, 0);
  const [flip, rotate] = useState(records.flip);
  const [selected, select] = useState<Square>();
  const [promos, promote] = useState<Move[]>([]);
  const [action, ask] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const c = g.board,
    turn = c.turn(),
    history = g.history,
    last = history.at(-1);
  const [human, setHuman] = useState<"local" | "bots" | Color>("local");
  const [level, setLevel] = useState(2);
  const [skills, setSkills] = useState({ w: 2, b: 2 });
  const duel = human === "bots";
  const [paused, pauseBot] = useState(false);
  const [seat, setSeat] = useState<Color | "random">("w");
  function applySeat(choice: Color | "random" | "local" | "bots") {
    setStarted(false);
    const side =
      choice === "random"
        ? crypto.getRandomValues(new Uint8Array(1))[0] < 128
          ? "w"
          : "b"
        : choice;
    if (choice !== "local" && choice !== "bots") setSeat(choice);
    setHuman(side);
    pauseBot(false);
    dismiss();
    select(undefined);
    if (side !== "local") {
      records.flip = side === "b";
      rotate(records.flip);
      persist();
    }
  }
  const [started, setStarted] = useState(false);
  const waiting = !started && !review && !g.result;
  const bot =
    started && !review && human !== "local" && turn !== human && !g.result;
  const [profiles, profilesChange] = useState({
    w: { skill: 20, seconds: 15 },
    b: { skill: 20, seconds: 15 },
    single: { skill: 20, seconds: 15 },
  });
  const profile = profiles[duel ? turn : "single"];
  const skill = duel ? skills[turn] : level;
  const botReady = bot && !paused && !action;
  const latest = useRef(play);
  useLayoutEffect(() => {
    latest.current = play;
  });
  useEffect(() => {
    if (!botReady) return;
    let stale = false,
      stop: (() => void) | undefined;
    const fen = c.fen();
    const timer = setTimeout(() => {
      function failed() {
        if (!stale) {
          pauseBot(true);
          report("电脑走棋失败，请重试");
        }
      }
      stop = botTurn(
        g,
        skill,
        profile,
        (lan) => {
          if (stale || fen !== c.fen() || g.result) return;
          const move = g.options().find((m) => m.lan === lan);
          if (move) latest.current(move);
          else failed();
        },
        failed,
      );
    }, 320);
    return () => {
      stale = true;
      clearTimeout(timer);
      stop?.();
    };
  }, [botReady, skill, profile, g, ply]);
  const [strength, setStrength] = useState(
    () => localStorage.getItem("hintLevel") || "1",
  );
  const [hint, setHint] = useState<{
    game: Game;
    ply: number;
    move?: Move;
    text: string;
  }>();
  const request = useRef(0);
  const shown =
    !review && !g.result && hint?.game === g && hint.ply === ply
      ? hint
      : undefined;
  function dismiss() {
    request.current++;
    setHint(undefined);
  }
  const prepared = useRef<{
    fen: string;
    strength: string;
    pending: ReturnType<typeof analyse>;
    ready: boolean;
  } | null>(null);
  function prepare(fen: string) {
    const old = prepared.current;
    if (old && old.fen === fen && old.strength === strength) return old;
    const pending = analyse(
      fen,
      strength === "3" ? [26, 3500] : strength === "2" ? "standard" : "quick",
      2,
    );
    const entry = { fen, strength, pending, ready: false };
    prepared.current = entry;
    pending.then(
      () => {
        entry.ready = true;
      },
      () => {
        if (prepared.current === entry) prepared.current = null;
      },
    );
    return entry;
  }
  const canHint = started && !review && !g.result && (!bot || paused);
  useEffect(() => {
    if (canHint) prepare(c.fen());
    return () => {
      request.current++;
    };
  }, [g, ply, strength, canHint]);
  async function suggest() {
    const ticket = ++request.current;
    const fen = c.fen();
    const entry = prepare(fen);
    if (!entry.ready) setHint({ game: g, ply, text: "正在分析中…" });
    try {
      const [best, alternative] = await entry.pending;
      if (ticket !== request.current || fen !== c.fen()) return;
      const move = g.options().find((m) => m.lan === best?.pv[0]);
      if (!move) throw Error();
      if (!bot && strength !== "1") select(move.from);
      setHint({
        game: g,
        ply,
        move,
        text:
          strength === "1"
            ? "看看 " + move.from + " 的" + names[move.piece]
            : strength === "2"
              ? move.from + " → " + move.to + " · " + move.san
              : "建议 " +
                move.san +
                "\n" +
                describe(fen, best, 9, true) +
                (alternative ? "\n备选 " + describe(fen, alternative) : ""),
      });
    } catch {
      if (ticket === request.current)
        setHint({ game: g, ply, text: "暂无建议，请重试" });
    }
  }
  const moves = selected ? g.options(selected) : [];
  const intended = g.prospectiveClaims();
  const modal = promos.length ? "选择升变棋子" : action;
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (review && !studying)
      log.current
        ?.querySelector(".current")
        ?.scrollIntoView({ block: "nearest" });
    else if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [history.length, review]);
  function close() {
    promote([]);
    ask("");
  }
  function finish(event?: Move | "start") {
    if (event !== "start") {
      dirty.current = true;
      persist();
    }
    if (audio)
      sound(event === "start" ? "start" : g.result ? "end" : (event ?? "end"));
    select(undefined);
    close();
    refresh();
  }
  const dropped = useRef(false);
  useLayoutEffect(() => {
    if (last && (!review || studying)) animateMove(last, dropped.current);
    dropped.current = false;
  }, [last]);
  function play(m: Move, fromDrag = false) {
    dropped.current = fromDrag;
    dismiss();
    pauseBot(false);
    g.play(m);
    records.moved();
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
    if (!started || bot || review || g.result) return;
    const list = moves.filter((m) => m.to === s);
    if (list.length > 1) promote(list);
    else if (list.length) play(list[0], fromDrag);
    else {
      if (shown?.move?.from !== s) dismiss();
      select(
        (selected !== s || shown?.move?.from === s) && c.get(s)?.color === turn
          ? s
          : undefined,
      );
    }
  }
  function confirm() {
    if (action === "重新开局？") {
      if (!replaceGame(new Game())) {
        close();
        return;
      }
    }
    if (action === "重新开局？" && human !== "local" && !duel) applySeat(seat);
    if (action !== "重新开局？")
      records.record({ label: action === "确认认输？" ? "认输" : "协议和棋" });
    if (action === "确认认输？")
      g.result = (turn === "w" ? "黑方" : "白方") + "胜 · 认输";
    if (action === "双方同意和棋？") g.result = "和棋 · 协议";
    if (action === "重新开局？") {
      dismiss();
      close();
    } else finish();
  }
  function flipBoard() {
    if (!review) {
      records.record({ label: "翻转棋盘", flip });
      records.flip = !flip;
      persist();
    }
    rotate(!flip);
  }
  const handleCommand = useRef(onCommand);
  function onCommand(
    command: string,
    name?: string,
    data?: Uint8Array<ArrayBuffer>,
  ) {
    if (document.querySelector("dialog[open]")) {
      if (command === "open") report("请关闭对话框后重新打开棋谱");
      return;
    }
    if (command === "open" && name && data)
      void openGame(new File([data], name));
    if (command === "new") ask("重新开局？");
    if (command === "flip") flipBoard();
    if ((command === "save" || command === "saveAs") && last && !review)
      save(command);
  }
  useLayoutEffect(() => {
    handleCommand.current = onCommand;
  });
  useLayoutEffect(
    () =>
      window.macBoard?.subscribe((...args) => handleCommand.current(...args)),
    [],
  );
  function save(mode: "save" | "saveAs") {
    const text = notation(live);
    if (window.pgnFiles) {
      if (window.pgnFiles.guard(text, mode)) dirty.current = false;
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text]));
    a.download = `ChessBan-${Date.now()}.pgn`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function player(color: Color) {
    const active = !waiting && !g.result && color === turn;
    return (
      <div className="player">
        <Piece color={color} type="k" />
        {side[color]}
        {human !== "local" &&
          !review &&
          (human === color
            ? " · 你"
            : " · 电脑 " + levels[duel ? skills[color] : level])}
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
        <Choice
          label="对局模式"
          options={["人机对战", "双人对战", "双机对战"]}
          value={duel ? 2 : human === "local" ? 1 : 0}
          onPick={(i) => applySeat(i === 2 ? "bots" : i ? "local" : seat)}
        />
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
        <button title="翻转棋盘" onClick={flipBoard}>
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
            {shown?.move && strength !== "1" && (
              <Arrows
                arrows={[{ move: shown.move.lan, color: "#008665" }]}
                flip={flip}
              />
            )}
            {studying && <Arrows arrows={arrows} flip={flip} />}
            {(flip ? squares.reverse() : squares).map(({ piece: p, s }, i) => {
              const target = moves.some((m) => m.to === s);
              const check = p?.type === "k" && p.color === turn && c.inCheck();
              return (
                <button
                  key={s}
                  aria-label={s + (p ? side[p.color] + names[p.type] : "")}
                  disabled={waiting}
                  data-square={s}
                  data-hint={shown?.move?.from === s || undefined}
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
                  data-movable={
                    started &&
                    !bot &&
                    !review &&
                    !!p &&
                    p.color === turn &&
                    !g.result
                  }
                  onPointerDown={(e) => {
                    if (!e.isPrimary || e.button !== 0) return;
                    ignoreClick.current = false;
                    if (
                      !started ||
                      bot ||
                      review ||
                      !p ||
                      p.color !== turn ||
                      g.result
                    )
                      return;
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
        <aside className={studying ? "studio" : undefined}>
          <div className="status" role="status">
            <div className="round">
              {waiting
                ? "准备对局"
                : g.result
                  ? "对局结束"
                  : `第 ${c.moveNumber()} 回合`}
            </div>
            {!waiting && !g.result && <i className={"turn " + turn} />}
            {waiting
              ? "等待开始"
              : g.result ||
                (bot
                  ? paused
                    ? "电脑已暂停"
                    : "电脑思考中"
                  : side[turn] + "走棋" + (c.inCheck() ? " · 将军" : ""))}
          </div>
          {!review && duel && (
            <div className="botOptions">
              {(["w", "b"] as const).map((color) => (
                <label key={color}>
                  {side[color]}
                  <Choice
                    label={side[color] + "棋力"}
                    options={levels}
                    value={skills[color]}
                    onPick={(v) => setSkills({ ...skills, [color]: v })}
                  />
                </label>
              ))}
            </div>
          )}
          {!review && !duel && human !== "local" && (
            <div className="botOptions">
              <label>
                人机强度
                <Choice
                  label="人机强度"
                  options={levels}
                  value={level}
                  onPick={setLevel}
                />
              </label>
              <label>
                玩家执子
                <Choice
                  label="玩家执子"
                  options={["黑", "白", "随机"]}
                  value={["b", "w", "random"].indexOf(seat)}
                  onPick={(i) => applySeat((["b", "w", "random"] as const)[i])}
                />
              </label>
            </div>
          )}
          {!review &&
            human !== "local" &&
            (["w", "b", "single"] as const).map((key) => {
              if (
                key === "single"
                  ? duel || level !== 6
                  : !duel || skills[key] !== 6
              )
                return null;
              const p = profiles[key];
              return (
                <div className="botTuning" key={key}>
                  {(["skill", "seconds"] as const).map((field) => (
                    <label key={field}>
                      {key === "single" ? "" : side[key]}
                      {field === "skill" ? "棋力" : "每步"}
                      <input
                        type="range"
                        min={field === "skill" ? 0 : 1}
                        max={field === "skill" ? 20 : 120}
                        value={p[field]}
                        onChange={(e) =>
                          profilesChange({
                            ...profiles,
                            [key]: { ...p, [field]: e.target.valueAsNumber },
                          })
                        }
                      />
                      <output>
                        {p[field]}
                        {field === "seconds" ? " 秒" : "/20"}
                      </output>
                    </label>
                  ))}
                </div>
              );
            })}
          <div className="heading">
            <ScrollText />
            棋谱
            <input
              ref={file}
              hidden
              type="file"
              accept=".pgn,.game"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void openGame(f);
              }}
            />
            <button title="导入棋局" onClick={() => file.current?.click()}>
              <Upload />
            </button>
            <button
              style={{ marginLeft: 0 }}
              title="导出 PGN"
              disabled={!last || !!review}
              onClick={() => save("saveAs")}
            >
              <Download />
            </button>
          </div>
          {!review && (
            <div className="historyTools">
              <button
                aria-label="撤回"
                title={"撤回" + (records.actions.at(-1)?.label ?? "")}
                disabled={!records.actions.length}
                onClick={() => back(false)}
              >
                <Undo2 />
                撤回 {records.actions.length}
              </button>
              <button
                aria-label="悔棋"
                title="悔一步"
                disabled={!records.plies}
                onClick={() => back(true)}
              >
                <StepBack />
                悔棋 {records.plies}
              </button>
              <button
                title="记录设置"
                onClick={() => (
                  preferences.current?.querySelector("form")?.reset(),
                  preferences.current?.showModal()
                )}
              >
                <Settings />
              </button>
            </div>
          )}
          {error && (
            <button role="alert" onClick={() => report("")}>
              {error}
              <X />
            </button>
          )}
          {review && (
            <div className="source">
              <span>
                {review.name} · {review.source.board.getHeaders().Result}
              </span>
              <button
                title="退出回看"
                onClick={() => {
                  teach(undefined);
                  setReview(undefined);
                }}
              >
                <X />
              </button>
            </div>
          )}
          {bot && !paused && duel && (
            <button onClick={() => pauseBot(true)}>暂停对战</button>
          )}
          {bot && paused && (
            <button
              onClick={() => {
                dismiss();
                select(undefined);
                pauseBot(false);
              }}
            >
              {duel ? "继续对战" : "继续电脑走棋"}
            </button>
          )}
          {waiting && (
            <button
              className="primary"
              onClick={() => {
                pauseBot(false);
                setStarted(true);
                if (audio) sound("start");
              }}
            >
              <Play />
              开始对局
            </button>
          )}
          {canHint && (
            <div className="tips">
              <button title="获取提示" onClick={suggest}>
                <Lightbulb />
                提示
              </button>
              <select
                aria-label="提示强度"
                value={strength}
                onChange={(e) => {
                  dismiss();
                  select(undefined);
                  setStrength(e.target.value);
                  localStorage.setItem("hintLevel", e.target.value);
                }}
              >
                <option value="1">轻提示 · 棋子</option>
                <option value="2">标准 · 走法</option>
                <option value="3">深入 · 变化线</option>
              </select>
              {shown && (
                <button
                  className="advice"
                  title="收起提示"
                  onClick={() => {
                    dismiss();
                    select(undefined);
                  }}
                >
                  {shown.text}
                  <X />
                </button>
              )}
            </div>
          )}
          {(review || live.result || ply > 0) && (
            <Analysis
              source={review?.source ?? live}
              position={g}
              manual={manual}
              active={studying}
              audible={audio}
              step={step}
              draw={draw}
              exit={() => {
                if (review?.source === live) setReview(undefined);
                teach(undefined);
                draw([]);
              }}
              start={() => {
                dismiss();
                select(undefined);
                const source = review?.source ?? live;
                teach(source);
                setReview({
                  source,
                  name: review?.name ?? "本局复盘",
                  position: replay(source, 0),
                });
              }}
            />
          )}
          <div className="cols">
            <span>回合</span>
            <span>白方</span>
            <span>黑方</span>
          </div>
          <div className="log" ref={log}>
            {!line.length && (
              <div className="empty">
                <Piece type="n" color="b" />
                等待白方开局
              </div>
            )}
            {Array.from(
              { length: Math.ceil((line.length + offset) / 2) },
              (_, i) => (
                <div key={i} className="row">
                  <span>{first + i}</span>
                  {[2 * i - offset, 2 * i + 1 - offset].map((j) => (
                    <button
                      key={j}
                      disabled={!review || !line[j]}
                      className={j === ply - 1 && line[j] ? "current" : ""}
                      onClick={() => jump(j + 1)}
                    >
                      {line[j]?.san}
                      {line[j] && <em>{marks.get(line[j])}</em>}
                    </button>
                  ))}
                </div>
              ),
            )}
          </div>
          {review ? (
            <>
              <div className="review">
                <button
                  title="起始局面"
                  disabled={!ply}
                  onClick={() => jump(0)}
                >
                  <SkipBack />
                </button>
                <button
                  title="上一步"
                  disabled={!ply}
                  onClick={() => jump(ply - 1)}
                >
                  <ChevronLeft />
                </button>
                {ply}/{line.length}
                <button
                  title="下一步"
                  disabled={ply === line.length}
                  onClick={() => jump(ply + 1)}
                >
                  <ChevronRight />
                </button>
                <button
                  title="最后一步"
                  disabled={ply === line.length}
                  onClick={() => jump(line.length)}
                >
                  <SkipForward />
                </button>
              </div>
              <button
                className="primary"
                disabled={review.source !== live && !!g.result}
                onClick={() => {
                  if (review.source === live) {
                    teach(undefined);
                    setReview(undefined);
                    draw([]);
                    return;
                  }
                  if (replaceGame(replay(review.source, ply))) {
                    setStarted(true);
                    teach(undefined);
                  }
                }}
              >
                <Play />
                {review.source === live ? "返回原局" : "从这里续下"}
              </button>
            </>
          ) : (
            <>
              {waiting ? null : g.claimReason() ? (
                <button
                  onClick={() => {
                    records.record({ label: "申请和棋" });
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
                  disabled={
                    waiting ||
                    human !== "local" ||
                    !!g.result ||
                    history.length < 2
                  }
                  onClick={() => ask("双方同意和棋？")}
                >
                  <Handshake />
                  议和
                </button>
                <button
                  disabled={waiting || bot || !!g.result}
                  onClick={() => ask("确认认输？")}
                >
                  <Flag />
                  认输
                </button>
              </footer>
            </>
          )}
        </aside>
      </main>
      <dialog ref={preferences} className="recordPrefs">
        <form
          key={JSON.stringify(records.settings)}
          method="dialog"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            preferences.current?.close();
            records.configure({
              actions: Number(data.get("actions")),
              plies: Number(data.get("plies")),
              actionDisk: data.get("actionDisk") === "disk",
              plyDisk: data.get("plyDisk") === "disk",
            });
            persist();
            refresh();
          }}
        >
          <div className="heading">
            记录设置
            <button
              type="button"
              title="关闭记录设置"
              onClick={() => preferences.current?.close()}
            >
              <X />
            </button>
          </div>
          {(["actions", "plies"] as const).map((key) => {
            const disk = key === "actions" ? "actionDisk" : "plyDisk";
            return (
              <label key={key}>
                {key === "actions" ? "撤回操作" : "悔棋步数"}
                <input
                  name={key}
                  type="number"
                  required
                  min={1}
                  max={500}
                  defaultValue={records.settings[key]}
                />
                <select
                  name={disk}
                  defaultValue={records.settings[disk] ? "disk" : "memory"}
                >
                  <option value="memory">内存</option>
                  <option value="disk">磁盘</option>
                </select>
              </label>
            );
          })}
          <button className="primary">保存设置</button>
        </form>
      </dialog>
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
                  records.record({ label: "申请和棋" });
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
