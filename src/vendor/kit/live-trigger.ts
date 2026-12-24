// vendored from code-kit@0.145.0, src/ts/pure/live-trigger.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Origin: obsidian-kit `src/apps/slide-deck/core/live-trigger.ts` (5b6992a8e, Welle 50), lifted unchanged except that the base values are options.
//
// When a preview that follows a text while it is typed should draw again: shortly after the last change, and at the latest after an upper
// limit while typing goes on. Drawing blocks the main thread and with it the typing, so both waits follow what the LAST drawing cost: while
// typing goes on, at most one fifth of the time (`costFactor`) goes into drawing, and the quiet time stays at most `quietCapMs`. Both waits lie above the cost,
// so a drawing normally finishes before the next one overtakes it. Default values measured 2026-12-23 in headless Chrome on an M5 (30 slides
// up to 310 ms; 4x throttled up to 1.6 s).

import { debounced, type DebounceTimers } from "./debounce";

/** The base values; every one has a default. */
export interface LivePaceOptions {
  /** Quiet time after the last change while drawing is cheap. Default 400. */
  quietMs?: number | undefined;
  /** Upper limit while typing goes on, while drawing is cheap. Default 2000. */
  maxWaitMs?: number | undefined;
  /** The quiet time never grows beyond this. Default 2000. */
  quietCapMs?: number | undefined;
  /** The quiet time is at least this many times the last cost. Default 2. */
  quietFactor?: number | undefined;
  /** The upper limit is at least this many times the last cost (5 means at most one fifth of the time draws). Default 5. */
  costFactor?: number | undefined;
}

export const LIVE_QUIET_MS = 400;
export const LIVE_MAX_WAIT_MS = 2_000;

/** Quiet time and upper limit after a drawing that took `cost` milliseconds. */
export function livePace(cost: number, o: LivePaceOptions = {}): { quiet: number; maxWait: number } {
  const quiet = o.quietMs ?? LIVE_QUIET_MS;
  return {
    quiet: Math.min(o.quietCapMs ?? 2_000, Math.max(quiet, (o.quietFactor ?? 2) * cost)),
    maxWait: Math.max(o.maxWaitMs ?? LIVE_MAX_WAIT_MS, (o.costFactor ?? 5) * cost),
  };
}

export interface LiveTrigger {
  /** A change: restarts the quiet time; the upper limit runs from the first change. */
  schedule(): void;
  /** How long the last drawing took, in milliseconds. */
  cost(ms: number): void;
  dispose(): void;
}

/** Two debouncers: whichever is due first fires and takes the other with it. `debounced` holds its wait as a constant, so the timer port
 *  puts in the current one. */
export function createLiveTrigger<H>(fire: () => void, timers: DebounceTimers<H>, o: LivePaceOptions = {}): LiveTrigger {
  let pace = livePace(0, o);
  const run = (): void => { quiet.cancel(); limit.cancel(); fire(); };
  const clear = (id: H): void => { timers.clearTimeout(id); };
  const quiet = debounced(run, pace.quiet, { setTimeout: (fn) => timers.setTimeout(fn, pace.quiet), clearTimeout: clear });
  const limit = debounced(run, pace.maxWait, { setTimeout: (fn) => timers.setTimeout(fn, pace.maxWait), clearTimeout: clear });
  return {
    schedule() { quiet.schedule(); if (!limit.pending) limit.schedule(); },
    cost(ms) { pace = livePace(ms, o); },
    dispose() { quiet.dispose(); limit.dispose(); },
  };
}
