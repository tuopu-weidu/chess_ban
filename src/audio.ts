import type { Move } from "chess.js";
export const labels = { move: "落子", capture: "吃子", end: "终局" };
export type Cue = keyof typeof labels;
const samples = {
  move: "board.wav",
  capture: "impact_wood_medium_000.ogg",
  end: "impact_wood_light_001.ogg",
};
let second: number | undefined;
export const tones = {
  clack: "咯噔",
  glug: "咕咚",
  tick: "嗒嗒",
  thump: "闷咚",
};
export function selected(id: Cue) {
  const tone = localStorage.getItem("tone:" + id);
  if (tone && Object.hasOwn(tones, tone)) return tone;
  if (tone === "default") return tone;
  return localStorage.getItem("cue:" + id) ? "custom" : "default";
}
export function selectTone(id: Cue, tone: string) {
  stopSound();
  voices.delete(id);
  localStorage.setItem("tone:" + id, tone);
}
const voices = new Map<string, HTMLAudioElement>();
const levels = new WeakMap<HTMLAudioElement, number>();
export const defaultVolume = 50;
const saved = Number(localStorage.getItem("masterVolume") ?? defaultVolume);
export let masterVolume =
  Number.isFinite(saved) && saved >= 0 && saved <= 100 ? saved : defaultVolume;

let output: WaveShaperNode | undefined;
function connect(voice: HTMLAudioElement) {
  try {
    if (!output) {
      const ctx = new AudioContext();
      const limiter = ctx.createWaveShaper();
      // Boost quiet transients while keeping the combined peak below full scale.
      limiter.curve = Float32Array.from(
        { length: 4097 },
        (_, i) => 0.97 * Math.tanh(3.5 * (i / 2048 - 1)),
      );
      limiter.connect(ctx.destination);
      output = limiter;
    }
    if (output.context instanceof AudioContext)
      output.context.createMediaElementSource(voice).connect(output);
  } catch {
    // Keep native playback if Web Audio is unavailable.
  }
}
export function setMasterVolume(percent: number) {
  masterVolume = Math.max(0, Math.min(100, percent));
  localStorage.setItem("masterVolume", String(masterVolume));
  voices.forEach((voice) => {
    voice.volume = ((levels.get(voice) ?? 1) * masterVolume) / 100;
  });
}
export function stopSound() {
  window.clearTimeout(second);
  voices.forEach((v) => v.pause());
}
export function hit(id: Cue, volume = 1, rate = 1) {
  let voice = voices.get(id);
  if (!voice) {
    const tone = selected(id);
    voice = new Audio(
      tone === "custom"
        ? localStorage.getItem("cue:" + id)!
        : "./audio/" + (tone === "default" ? samples[id] : tone + ".wav"),
    );
    connect(voice);
    voices.set(id, voice);
  }
  if (
    output?.context instanceof AudioContext &&
    output.context.state === "suspended"
  )
    void output.context.resume().catch(() => {});
  voice.currentTime = 0;
  levels.set(voice, volume);
  voice.volume = (volume * masterVolume) / 100;
  voice.preservesPitch = false;
  voice.playbackRate = rate;
  void voice.play().catch(() => {});
}
export function replace(id: Cue, data?: string) {
  if (data) localStorage.setItem("cue:" + id, data);
  else localStorage.removeItem("cue:" + id);
  selectTone(id, data ? "custom" : "default");
}
export function sound(event: "start" | "end" | Move) {
  window.clearTimeout(second);
  if (event === "start") return hit("move", 0.7);
  if (event === "end") return hit("end");
  if (event.captured) hit("capture");
  else
    hit("move", 1, event.promotion ? 1.15 : event.san.endsWith("+") ? 1.07 : 1);
  if (event.isKingsideCastle() || event.isQueensideCastle())
    second = window.setTimeout(() => hit("move", 0.7, 0.93), 125);
}
