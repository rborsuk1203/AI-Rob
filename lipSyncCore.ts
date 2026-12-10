/**
 * Pure lip-sync / blink logic for AI Rob.
 * No Remotion or React imports here, so everything can be unit-tested in plain Node.
 * The Remotion hooks live in ./lipSync.ts and re-export everything from this file.
 */
import type { Mouth } from "./AIRob";

export type { Mouth };

/* ------------------------------------------------------------------ */
/* Input formats                                                       */
/* ------------------------------------------------------------------ */

/** Rhubarb Lip Sync mouth shapes (A–H basic + extended, X = idle). */
export type RhubarbShape = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "X";

/** (a) Rhubarb JSON output: `rhubarb -f json -o cues.json audio.wav` */
export interface RhubarbJson {
  metadata?: { soundFile?: string; duration?: number };
  mouthCues: { start: number; end: number; value: string }[];
}
/** (b) Generic phoneme timings, in seconds. ARPAbet (stress digits allowed, e.g. "AH0"). */
export interface PhonemeTiming { start: number; end: number; phoneme: string }
/** (c) Word-level timings, in seconds (TTS word boundaries, Whisper word timestamps, ...). */
export interface WordTiming { start: number; end: number; word: string }
/** Normalized cue: what the resolver works with. */
export interface MouthCue { start: number; end: number; mouth: Mouth }

export type LipSyncInput = RhubarbJson | PhonemeTiming[] | WordTiming[] | MouthCue[];

/* ------------------------------------------------------------------ */
/* Mappings                                                            */
/* ------------------------------------------------------------------ */

/** Special value: "use the rest mouth" (whatever `rest` is set to). */
export const REST = "rest" as const;
export type MouthOrRest = Mouth | typeof REST;

export const DEFAULT_RHUBARB_MAP: Record<RhubarbShape, MouthOrRest> = {
  A: "closed", // M, B, P
  B: "E",      // K, S, T, EE … clenched teeth, slightly open
  C: "E",      // EH, AE … open with teeth
  D: "open",   // AA … wide open
  E: "mid",    // AO, ER … slightly rounded
  F: "O",      // UW, OW, W … puckered
  G: "mid",    // F, V … teeth on lip
  H: "mid",    // L … tongue up
  X: REST,     // idle / silence
};

export const DEFAULT_ARPABET_MAP: Record<string, MouthOrRest> = {
  // lips closed
  M: "closed", B: "closed", P: "closed",
  // wide open vowels
  AA: "open", AE: "open", AH: "open", AY: "open", AW: "open",
  // spread / teeth
  IY: "E", IH: "E", EH: "E", EY: "E",
  S: "E", Z: "E", T: "E", D: "E", N: "E", K: "E", G: "E", NG: "E",
  Y: "E", CH: "E", JH: "E", SH: "E", ZH: "E",
  // rounded
  UW: "O", UH: "O", OW: "O", OY: "O", AO: "O", W: "O", R: "O",
  // in-between
  ER: "mid", AX: "mid", F: "mid", V: "mid", L: "mid", HH: "mid", TH: "mid", DH: "mid",
  // silence markers used by aligners (MFA, Gentle, …)
  SIL: REST, SP: REST, SPN: REST, "": REST,
};

export interface MappingOptions {
  /** Partial override merged over DEFAULT_RHUBARB_MAP, e.g. `{ B: "grin" }`. */
  rhubarbMap?: Partial<Record<RhubarbShape, MouthOrRest>>;
  /** Partial override merged over DEFAULT_ARPABET_MAP, e.g. `{ AA: "grin" }`. Keys are upper-case, no stress digit. */
  arpabetMap?: Partial<Record<string, MouthOrRest>>;
  /** Mouth for unknown phonemes. Default "mid". */
  unknownMouth?: Mouth;
}

const isMouthCueArray = (a: unknown[]): a is MouthCue[] => a.length > 0 && typeof (a[0] as MouthCue).mouth === "string";

export function rhubarbToMouth(value: string, opts: MappingOptions = {}): MouthOrRest {
  const map = { ...DEFAULT_RHUBARB_MAP, ...opts.rhubarbMap };
  return (map as Record<string, MouthOrRest | undefined>)[value.toUpperCase()] ?? opts.unknownMouth ?? "mid";
}

/** "AH0" -> "AH"; case-insensitive. */
export function normalizeArpabet(p: string): string {
  return p.trim().toUpperCase().replace(/[0-2]$/, "");
}

export function arpabetToMouth(phoneme: string, opts: MappingOptions = {}): MouthOrRest {
  const map = { ...DEFAULT_ARPABET_MAP, ...opts.arpabetMap };
  return map[normalizeArpabet(phoneme)] ?? opts.unknownMouth ?? "mid";
}

/* ------------------------------------------------------------------ */
/* Converters → MouthCue[]  (REST cues are dropped: gaps become rest)  */
/* ------------------------------------------------------------------ */

const keep = (c: { start: number; end: number; mouth: MouthOrRest }): c is MouthCue => c.mouth !== REST && c.end > c.start;

export function fromRhubarb(json: RhubarbJson, opts: MappingOptions = {}): MouthCue[] {
  return json.mouthCues.map(c => ({ start: c.start, end: c.end, mouth: rhubarbToMouth(c.value, opts) })).filter(keep);
}

export function fromPhonemes(list: PhonemeTiming[], opts: MappingOptions = {}): MouthCue[] {
  return list.map(c => ({ start: c.start, end: c.end, mouth: arpabetToMouth(c.phoneme, opts) })).filter(keep);
}

export interface WordOptions {
  /** Approximate length of one mouth shape inside a word, seconds. Default 0.11. */
  segmentSeconds?: number;
  /** Gaps between words shorter than this get a "closed" mouth; longer gaps fall to rest. Default 0.3. */
  closeGapSeconds?: number;
}

/** Pick a plausible vowel shape for a letter group. */
function vowelShape(v: string): Mouth {
  const c = v[0];
  if (c === "a") return "open";
  if (c === "o" || c === "u" || c === "w") return "O";
  if (c === "e" || c === "i" || c === "y") return "E";
  return "mid";
}

/**
 * (c) Word timings → approximate mouth cues.
 * Each word is split into ~segmentSeconds chunks that cycle through shapes derived from the word's
 * vowel groups (a→open, e/i/y→E, o/u→O), interleaved with "mid". Words starting with m/b/p open
 * from "closed". Short gaps between words close the mouth; long gaps (and silence) fall to rest.
 */
export function fromWords(words: WordTiming[], opts: WordOptions = {}): MouthCue[] {
  const seg = opts.segmentSeconds ?? 0.11;
  const closeGap = opts.closeGapSeconds ?? 0.3;
  const out: MouthCue[] = [];
  const sorted = [...words].filter(w => w.end > w.start).sort((a, b) => a.start - b.start);
  sorted.forEach((w, i) => {
    const text = w.word.toLowerCase().replace(/[^a-z]/g, "");
    const vowels = text.match(/[aeiouy]+/g) ?? [];
    const pattern: Mouth[] = vowels.length ? vowels.flatMap(v => [vowelShape(v), "mid" as Mouth]) : ["mid", "open"];
    if (pattern.length > 1) pattern.pop(); // don't end on the filler "mid" if we have a real vowel
    const dur = w.end - w.start;
    const n = Math.max(1, Math.round(dur / seg));
    const step = dur / n;
    const bilabial = /^[mbp]/.test(text);
    for (let k = 0; k < n; k++) {
      const mouth: Mouth = bilabial && k === 0 && n > 1 ? "closed" : pattern[(k - (bilabial && n > 1 ? 1 : 0) + pattern.length) % pattern.length];
      out.push({ start: w.start + k * step, end: w.start + (k + 1) * step, mouth });
    }
    const next = sorted[i + 1];
    if (next) {
      const gap = next.start - w.end;
      if (gap > 0 && gap < closeGap) out.push({ start: w.end, end: next.start, mouth: "closed" });
    }
  });
  return out;
}

export type ToCuesOptions = MappingOptions & WordOptions;

/** Auto-detect the input format and normalize it to sorted MouthCue[]. */
export function toCues(input: LipSyncInput, opts: ToCuesOptions = {}): MouthCue[] {
  let cues: MouthCue[];
  if (!Array.isArray(input)) {
    if (input && Array.isArray((input as RhubarbJson).mouthCues)) cues = fromRhubarb(input, opts);
    else throw new Error("lipSync: unknown cue object (expected Rhubarb JSON with `mouthCues`)");
  } else if (input.length === 0) cues = [];
  else if (isMouthCueArray(input)) cues = input.filter(c => c.end > c.start);
  else if ("phoneme" in input[0]) cues = fromPhonemes(input as PhonemeTiming[], opts);
  else if ("word" in input[0]) cues = fromWords(input as WordTiming[], opts);
  else throw new Error("lipSync: unknown cue array (items need `phoneme`, `word` or `mouth`)");
  return [...cues].sort((a, b) => a.start - b.start);
}

/* ------------------------------------------------------------------ */
/* Resolving cues at a time / frame                                    */
/* ------------------------------------------------------------------ */

export interface ResolveOptions {
  /** Mouth when no cue is active (silence). Default "closed". */
  rest?: Mouth;
  /** Seconds to shift the cues by (positive = mouth moves later). Default 0. */
  offset?: number;
}

/** Mouth at time `t` (seconds) for already-normalized, sorted cues. Binary search. */
export function mouthAtTime(cues: MouthCue[], t: number, opts: ResolveOptions = {}): Mouth {
  const rest = opts.rest ?? "closed";
  const tt = t - (opts.offset ?? 0);
  let lo = 0, hi = cues.length - 1, found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].start <= tt) { found = mid; lo = mid + 1; } else hi = mid - 1;
  }
  // walk back in case of overlapping cues
  for (let i = found; i >= 0 && i > found - 4; i--) if (tt >= cues[i].start && tt < cues[i].end) return cues[i].mouth;
  return rest;
}

/**
 * Anti-flicker: any run of identical values shorter than `minHold` frames is absorbed by the
 * previous run (the previous shape is held longer). A leading short run is absorbed by the next run.
 */
export function applyMinHold<T>(track: T[], minHold: number): T[] {
  if (minHold <= 1 || track.length === 0) return [...track];
  const runs: { v: T; n: number }[] = [];
  for (const v of track) {
    const last = runs[runs.length - 1];
    if (last && last.v === v) last.n++; else runs.push({ v, n: 1 });
  }
  let changed = true;
  while (changed && runs.length > 1) {
    changed = false;
    for (let i = 0; i < runs.length; i++) {
      if (runs[i].n >= minHold || runs.length === 1) continue;
      const target = i > 0 ? i - 1 : i + 1;
      runs[target].n += runs[i].n;
      runs.splice(i, 1);
      // merge neighbours that became equal
      for (let j = 1; j < runs.length; j++) if (runs[j].v === runs[j - 1].v) { runs[j - 1].n += runs[j].n; runs.splice(j, 1); j--; }
      changed = true;
      break;
    }
  }
  return runs.flatMap(r => Array<T>(r.n).fill(r.v));
}

export interface TrackOptions extends ResolveOptions {
  /** Minimum frames a mouth shape is held. Default 2 (use 3 for a calmer look). */
  minHold?: number;
}

/** Per-frame mouth track for frames [0, durationInFrames). Sampled at each frame's start time. */
export function buildMouthTrack(cues: MouthCue[], fps: number, durationInFrames: number, opts: TrackOptions = {}): Mouth[] {
  const raw: Mouth[] = [];
  for (let f = 0; f < durationInFrames; f++) raw.push(mouthAtTime(cues, f / fps, opts));
  return applyMinHold(raw, opts.minHold ?? 2);
}

/* ------------------------------------------------------------------ */
/* Blinking                                                            */
/* ------------------------------------------------------------------ */

export interface BlinkOptions {
  /** Seed for the deterministic random sequence. Default 1. */
  seed?: number;
  /** Min / max seconds between blinks. Defaults 2 and 5. */
  minInterval?: number;
  maxInterval?: number;
  /** Min / max frames a blink lasts. Defaults 3 and 4. */
  minDuration?: number;
  maxDuration?: number;
  /** Probability (0–1) that a blink is followed by a quick second blink. Default 0.15. */
  doubleBlinkChance?: number;
  /** Set false to disable blinking entirely. */
  enabled?: boolean;
}

/** Small, fast, deterministic PRNG. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Blink windows [startFrame, endFrame) up to `untilFrame`. */
export function blinkSchedule(fps: number, untilFrame: number, opts: BlinkOptions = {}): [number, number][] {
  const rnd = mulberry32(opts.seed ?? 1);
  const minI = opts.minInterval ?? 2, maxI = opts.maxInterval ?? 5;
  const minD = opts.minDuration ?? 3, maxD = opts.maxDuration ?? 4;
  const dbl = opts.doubleBlinkChance ?? 0.15;
  const out: [number, number][] = [];
  let t = 0.6 + rnd() * (maxI - 0.6); // first blink somewhere in the first few seconds
  while (Math.round(t * fps) <= untilFrame) {
    const start = Math.round(t * fps);
    const len = minD + Math.floor(rnd() * (maxD - minD + 1));
    out.push([start, start + len]);
    let next = start + len;
    if (rnd() < dbl) { const s2 = next + 3; out.push([s2, s2 + minD]); next = s2 + minD; }
    t = Math.max(next / fps + 0.5, t + minI + rnd() * (maxI - minI));
  }
  return out;
}

/** Is AI Rob's blink active on this frame? Pure and deterministic for a given seed + fps. */
export function blinkAtFrame(frame: number, fps: number, opts: BlinkOptions = {}): boolean {
  if (opts.enabled === false) return false;
  return blinkSchedule(fps, frame, opts).some(([s, e]) => frame >= s && frame < e);
}

/* ------------------------------------------------------------------ */
/* Amplitude fallback                                                  */
/* ------------------------------------------------------------------ */

export interface AmplitudeOptions {
  /** Normalized loudness (0–1) above which the mouth is "mid". Default 0.12. */
  midThreshold?: number;
  /** Normalized loudness above which the mouth is "open". Default 0.45. */
  openThreshold?: number;
  /** Frames of trailing moving-average smoothing. Default 2 (0 = none). */
  smoothing?: number;
  /** Normalize levels to the loudest frame of the clip. Default true. */
  normalize?: boolean;
  /** Mouth below midThreshold. Default "closed". */
  rest?: Mouth;
  /** Minimum frames a shape is held. Default 2. */
  minHold?: number;
  /** Seconds to shift audio analysis (positive = mouth moves later). Default 0. */
  offset?: number;
}

/** RMS loudness of `samples` in a window of `windowSec` centred on time t. */
export function rmsAt(samples: ArrayLike<number>, sampleRate: number, t: number, windowSec: number): number {
  const half = Math.max(1, Math.floor((windowSec * sampleRate) / 2));
  const c = Math.floor(t * sampleRate);
  const a = Math.max(0, c - half), b = Math.min(samples.length, c + half);
  if (b <= a) return 0;
  let sum = 0;
  for (let i = a; i < b; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / (b - a));
}

export function levelToMouth(level: number, opts: AmplitudeOptions = {}): Mouth {
  if (level >= (opts.openThreshold ?? 0.45)) return "open";
  if (level >= (opts.midThreshold ?? 0.12)) return "mid";
  return opts.rest ?? "closed";
}

/** Per-frame loudness levels (0–1 when normalized) from raw mono samples. */
export function buildLevels(samples: ArrayLike<number>, sampleRate: number, fps: number, durationInFrames: number, opts: AmplitudeOptions = {}): number[] {
  const off = opts.offset ?? 0;
  let lv = Array.from({ length: durationInFrames }, (_, f) => rmsAt(samples, sampleRate, f / fps - off, 1 / fps));
  const sm = opts.smoothing ?? 2;
  if (sm > 0) lv = lv.map((_, f) => { let s = 0, n = 0; for (let k = Math.max(0, f - sm); k <= f; k++) { s += lv[k]; n++; } return s / n; });
  if (opts.normalize ?? true) { const peak = lv.reduce((m, v) => (v > m ? v : m), 1e-9); lv = lv.map(v => v / peak); }
  return lv;
}

export function buildAmplitudeTrack(samples: ArrayLike<number>, sampleRate: number, fps: number, durationInFrames: number, opts: AmplitudeOptions = {}): Mouth[] {
  const levels = buildLevels(samples, sampleRate, fps, durationInFrames, opts);
  return applyMinHold(levels.map(l => levelToMouth(l, opts)), opts.minHold ?? 2);
}
