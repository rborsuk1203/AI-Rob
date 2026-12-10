/* Unit tests for the pure lip-sync functions. Run: npm test */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import {
  applyMinHold, arpabetToMouth, blinkAtFrame, blinkSchedule, buildAmplitudeTrack, buildMouthTrack,
  fromWords, levelToMouth, mouthAtTime, rhubarbToMouth, toCues, RhubarbJson,
} from "./lipSyncCore";

const sample: RhubarbJson = JSON.parse(fs.readFileSync("sample-cues.json", "utf8"));

test("Rhubarb mapping (defaults + override)", () => {
  assert.equal(rhubarbToMouth("A"), "closed");
  assert.equal(rhubarbToMouth("B"), "E");
  assert.equal(rhubarbToMouth("C"), "E");
  assert.equal(rhubarbToMouth("D"), "open");
  assert.equal(rhubarbToMouth("E"), "mid");
  assert.equal(rhubarbToMouth("F"), "O");
  assert.equal(rhubarbToMouth("G"), "mid");
  assert.equal(rhubarbToMouth("H"), "mid");
  assert.equal(rhubarbToMouth("X"), "rest");
  assert.equal(rhubarbToMouth("B", { rhubarbMap: { B: "grin" } }), "grin");
  const cues = toCues(sample);
  assert.ok(cues.length > 10 && cues.every(c => c.mouth !== ("rest" as string)), "X cues are dropped (become rest)");
  assert.equal(mouthAtTime(cues, 0.45), "open"); // D at 0.38–0.55
  assert.equal(mouthAtTime(cues, 3.5), "O");     // F at 3.44–3.70
});

test("ARPAbet mapping incl. stress digits, case, silence and override", () => {
  for (const p of ["M", "B", "P"]) assert.equal(arpabetToMouth(p), "closed");
  assert.equal(arpabetToMouth("AA1"), "open");
  assert.equal(arpabetToMouth("ae"), "open");
  assert.equal(arpabetToMouth("IY0"), "E");
  assert.equal(arpabetToMouth("UW2"), "O");
  assert.equal(arpabetToMouth("F"), "mid");
  assert.equal(arpabetToMouth("V"), "mid");
  assert.equal(arpabetToMouth("sil"), "rest");
  assert.equal(arpabetToMouth("QQ"), "mid");
  assert.equal(arpabetToMouth("QQ", { unknownMouth: "neutral" }), "neutral");
  assert.equal(arpabetToMouth("AA", { arpabetMap: { AA: "grin" } }), "grin");
  const cues = toCues([{ start: 0, end: 0.1, phoneme: "M" }, { start: 0.1, end: 0.3, phoneme: "AA1" }, { start: 0.3, end: 0.5, phoneme: "sp" }, { start: 0.5, end: 0.7, phoneme: "UW1" }]);
  assert.deepEqual(cues.map(c => c.mouth), ["closed", "open", "O"]);
  assert.equal(mouthAtTime(cues, 0.4, { rest: "smile" }), "smile");
});

test("word fallback: cycles shapes, closes short gaps, rests on long gaps", () => {
  const words = [
    { start: 0.0, end: 0.4, word: "Hello" },
    { start: 0.5, end: 0.9, word: "boat" },   // 0.1 s gap -> closed
    { start: 2.0, end: 2.3, word: "free!" },  // 1.1 s gap -> rest
  ];
  const cues = fromWords(words);
  const hello = cues.filter(c => c.end <= 0.4 + 1e-9);
  assert.ok(hello.length >= 3, "word split into several segments");
  assert.ok(new Set(hello.map(c => c.mouth)).size >= 2, "segments cycle through different shapes");
  assert.equal(mouthAtTime(cues, 0.45), "closed", "short gap closes");
  assert.equal(mouthAtTime(cues, 0.52), "closed", "word starting with b opens from closed");
  assert.ok(cues.some(c => c.start >= 0.5 && c.end <= 0.9 && c.mouth === "O"), "'boat' gets an O");
  assert.equal(mouthAtTime(cues, 1.5, { rest: "smile" }), "smile", "long gap -> rest");
  assert.ok(cues.some(c => c.start >= 2 && c.mouth === "E"), "'free' gets an E");
  assert.deepEqual(toCues(words), cues, "toCues auto-detects word timings");
});

test("min-hold anti-flicker", () => {
  assert.deepEqual(applyMinHold(["a", "a", "a", "b", "a", "a", "c", "c", "c"], 2), ["a", "a", "a", "a", "a", "a", "c", "c", "c"]);
  assert.deepEqual(applyMinHold(["b", "a", "a", "a"], 2), ["a", "a", "a", "a"], "leading blip merges forward");
  assert.deepEqual(applyMinHold(["a", "b", "c"], 1), ["a", "b", "c"]);
  // a 1-frame cue at 30 fps disappears with minHold 2
  const cues = [{ start: 0, end: 0.2, mouth: "open" as const }, { start: 0.2, end: 0.233, mouth: "O" as const }, { start: 0.233, end: 0.5, mouth: "E" as const }];
  const track = buildMouthTrack(cues, 30, 15, { minHold: 2 });
  assert.ok(!track.includes("O"));
  let run = 1;
  for (let i = 1; i < track.length; i++) { if (track[i] === track[i - 1]) run++; else { assert.ok(run >= 2, "every run >= minHold"); run = 1; } }
  const full = buildMouthTrack(toCues(sample), 30, 130, { minHold: 3 });
  let r = 1, minRun = Infinity;
  for (let i = 1; i < full.length; i++) { if (full[i] === full[i - 1]) r++; else { minRun = Math.min(minRun, r); r = 1; } }
  assert.ok(minRun >= 3, `sample track min run ${minRun} >= 3`);
});

test("gaps and silence go to rest; offset shifts", () => {
  const cues = [{ start: 1, end: 1.5, mouth: "open" as const }];
  assert.equal(mouthAtTime(cues, 0.5), "closed");
  assert.equal(mouthAtTime(cues, 0.5, { rest: "smile" }), "smile");
  assert.equal(mouthAtTime(cues, 1.2), "open");
  assert.equal(mouthAtTime(cues, 1.5), "closed", "end is exclusive");
  assert.equal(mouthAtTime(cues, 2.0, { rest: "smile" }), "smile");
  assert.equal(mouthAtTime(cues, 1.1, { offset: 0.2 }), "closed");
  assert.equal(mouthAtTime(cues, 1.6, { offset: 0.2 }), "open");
  assert.equal(mouthAtTime([], 1), "closed");
  const tr = buildMouthTrack(toCues(sample), 30, 130, { rest: "smile" });
  assert.equal(tr[0], "smile");
  assert.equal(tr[129], "smile");
});

test("blink determinism, interval and duration", () => {
  const fps = 30, N = 30 * 60;
  const a = Array.from({ length: N }, (_, f) => blinkAtFrame(f, fps, { seed: 42 }));
  const b = Array.from({ length: N }, (_, f) => blinkAtFrame(f, fps, { seed: 42 }));
  const c = Array.from({ length: N }, (_, f) => blinkAtFrame(f, fps, { seed: 43 }));
  assert.deepEqual(a, b, "same seed -> same blinks");
  assert.notDeepEqual(a, c, "different seed -> different blinks");
  const sched = blinkSchedule(fps, N, { seed: 42, doubleBlinkChance: 0 });
  for (const [s, e] of sched) assert.ok(e - s >= 3 && e - s <= 4, "3–4 frames");
  for (let i = 1; i < sched.length; i++) {
    const gap = (sched[i][0] - sched[i - 1][0]) / fps;
    assert.ok(gap >= 2 - 1e-6 && gap <= 5 + 1e-6, `interval ${gap}s within 2–5 s`);
  }
  assert.ok(sched.length >= 12 && sched.length <= 30, `${sched.length} blinks/min`);
  assert.equal(blinkAtFrame(sched[0][0], fps, { seed: 42, enabled: false }), false);
});

test("amplitude fallback: thresholds, silence and loud tone", () => {
  assert.equal(levelToMouth(0.05), "closed");
  assert.equal(levelToMouth(0.2), "mid");
  assert.equal(levelToMouth(0.8), "open");
  const sr = 8000, s = new Float32Array(sr * 3);
  for (let i = sr; i < 2 * sr; i++) s[i] = Math.sin(i / 5) * (i < 1.5 * sr ? 0.3 : 1); // 1–1.5 s quiet, 1.5–2 s loud
  const tr = buildAmplitudeTrack(s, sr, 30, 90);
  assert.equal(tr[10], "closed");
  assert.equal(tr[38], "mid");
  assert.equal(tr[55], "open");
  assert.equal(tr[80], "closed");
});
