import type { Move } from "chess.js";
export const labels = { move: "落子", capture: "吃子", end: "终局" };
export type Cue = keyof typeof labels;
const samples = {
  move: "board.wav",
  capture: "impact_wood_medium_000.ogg",
  end: "impact_wood_light_001.ogg",
};
let second: number | undefined;
const voices = new Map<string, HTMLAudioElement>();
export function stopSound() {
  window.clearTimeout(second);
  voices.forEach((v) => v.pause());
}
export function hit(id: Cue, volume = 0.64, rate = 1) {
  let voice = voices.get(id);
  if (!voice) {
    voice = new Audio(
      localStorage.getItem("cue:" + id) ?? "./audio/" + samples[id],
    );
    voices.set(id, voice);
  }
  voice.currentTime = 0;
  voice.volume = volume;
  voice.preservesPitch = false;
  voice.playbackRate = rate;
  void voice.play().catch(() => {});
}
export function replace(id: Cue, data?: string) {
  if (data) localStorage.setItem("cue:" + id, data);
  else localStorage.removeItem("cue:" + id);
  stopSound();
  voices.delete(id);
}
export function sound(event: "start" | "end" | Move) {
  window.clearTimeout(second);
  if (event === "start") return hit("move", 0.45);
  if (event === "end") return hit("end");
  if (event.captured) hit("capture");
  else
    hit(
      "move",
      0.64,
      event.promotion ? 1.15 : event.san.endsWith("+") ? 1.07 : 1,
    );
  if (event.isKingsideCastle() || event.isQueensideCastle())
    second = window.setTimeout(() => hit("move", 0.45, 0.93), 125);
}
