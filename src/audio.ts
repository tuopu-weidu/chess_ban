import type { Move } from "chess.js";

let context: AudioContext | undefined;

export function sound(event: "start" | "end" | Move) {
  try {
    const ctx = (context ??= new AudioContext());
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    function note(hz: number, delay: number, length: number, level: number) {
      const start = now + delay;
      const tone = ctx.createOscillator(),
        gain = ctx.createGain();
      tone.frequency.value = hz;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(level, start + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      tone.connect(gain).connect(ctx.destination);
      tone.start(start);
      tone.stop(start + length);
    }
    function knock(hz: number, delay: number) {
      note(hz, delay, 0.105, 0.24);
      note(hz * 2.63, delay, 0.063, 0.115);
      note(hz * 5.17, delay, 0.031, 0.07);
    }
    if (typeof event === "string") {
      const chord = event === "start" ? [440, 660] : [659, 494, 330];
      chord.forEach((hz, i) => note(hz, i * 0.088, 0.36, 0.105));
      return;
    }
    knock(event.captured ? 210 : 310, 0);
    if (event.captured) knock(420, 0.045);
    if (event.isKingsideCastle() || event.isQueensideCastle())
      knock(265, 0.095);
    if (event.promotion) note(880, 0.09, 0.28, 0.1);
    if (event.san.endsWith("+")) note(659, 0.13, 0.31, 0.12);
  } catch {
    // Audio devices may be unavailable. Never block a move.
  }
}
