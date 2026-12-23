// vendored from obsidian-kit@0.162.3, src/apps/slide-deck/core/live-trigger.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { debounced, type DebounceTimers } from "../../../kit/debounce";

/** Wann eine Vorschau, die einer Notiz beim Tippen folgt, neu zeichnet: kurz nach der letzten Änderung, bei Dauertippen spätestens nach der Obergrenze.
 *
 *  Zeichnen blockiert den Haupt-Thread und damit das Tippen. Gemessen 2026-12-23 in Headless Chrome auf dem M5 (Bauen, Rahmen, Höhe; Theme kami): 30 Textfolien 15 ms,
 *  30 gemischte Folien (10 Mermaid, 10 KaTeX) 110 bis 180 ms, 30 Folien mit je einem Diagramm und Formeln 270 bis 310 ms; mit vierfach gedrosselter CPU 0,5 bis 0,6 s
 *  und 1,3 bis 1,6 s. Die Pausen folgen deshalb den Kosten des letzten Zeichnens ({@link livePace}): bis 200 ms gelten 400 ms und 2 s, darüber mehr. */
export const LIVE_QUIET_MS = 400;
export const LIVE_MAX_WAIT_MS = 2_000;

/** Pause nach der letzten Änderung und Obergrenze bei Dauertippen, wenn das letzte Zeichnen `cost` Millisekunden gekostet hat: bei Dauertippen geht höchstens ein
 *  Fünftel der Zeit ins Zeichnen, und die Pause bleibt bei höchstens 2 s. Weil beide Pausen über den Kosten liegen, wird eine Zeichnung in der Regel fertig, bevor die nächste sie überholt. */
export function livePace(cost: number): { quiet: number; maxWait: number } {
  return { quiet: Math.min(2_000, Math.max(LIVE_QUIET_MS, 2 * cost)), maxWait: Math.max(LIVE_MAX_WAIT_MS, 5 * cost) };
}

export interface LiveTrigger {
  /** Eine Änderung: stellt die Pause neu, die Obergrenze läuft ab der ersten Änderung. */
  schedule(): void;
  /** So lange hat das letzte Zeichnen gedauert. */
  cost(ms: number): void;
  dispose(): void;
}

/** Zwei Entpreller des Kits: wer zuerst fällig ist, feuert und nimmt den anderen mit. `debounced` trägt seine Pause als Konstante, deshalb setzt der Zeitgeber die geltende ein. */
export function createLiveTrigger<H>(fire: () => void, timers: DebounceTimers<H>): LiveTrigger {
  let pace = livePace(0);
  const run = (): void => { quiet.cancel(); limit.cancel(); fire(); };
  const quiet = debounced(run, LIVE_QUIET_MS, { setTimeout: (fn) => timers.setTimeout(fn, pace.quiet), clearTimeout: (id: H) => { timers.clearTimeout(id); } });
  const limit = debounced(run, LIVE_MAX_WAIT_MS, { setTimeout: (fn) => timers.setTimeout(fn, pace.maxWait), clearTimeout: (id: H) => { timers.clearTimeout(id); } });
  return {
    schedule() { quiet.schedule(); if (!limit.pending) limit.schedule(); },
    cost(ms) { pace = livePace(ms); },
    dispose() { quiet.dispose(); limit.dispose(); },
  };
}
