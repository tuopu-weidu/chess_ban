import type { Move } from "chess.js";
const samples = ["light_000", "light_001", "medium_000"];
let index = 0;
const voices = new Map<string, HTMLAudioElement>();
function hit(id: number, volume: number, rate = 1) {
  const name = samples[id];
  let voice = voices.get(name);
  if (!voice) {
    voice = new Audio("./audio/impact_wood_" + name + ".ogg");
    voices.set(name, voice);
  }
  voice.currentTime = 0;
  voice.volume = volume;
  voice.preservesPitch = false;
  voice.playbackRate = rate;
  void voice.play().catch(() => {});
}
export function sound(event: "start" | "end" | Move) {
  if (event === "start") return hit(1, 0.42);
  if (event === "end") return hit(2, 0.65, 0.9);
  const variant = index++ % 2;
  if (event.captured || event.promotion || event.san.endsWith("+"))
    hit(2, 0.72, event.promotion ? 1.25 : event.captured ? 1.08 : 1.16);
  else hit(variant, 0.56, 1.08);
  if (event.isKingsideCastle() || event.isQueensideCastle())
    setTimeout(() => hit(1 - variant, 0.45), 105);
}
