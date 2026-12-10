# AI Rob lip-sync for Remotion

`lipSync.ts` turns timings or audio into AI Rob's `mouth` prop and adds natural blinking.
The pure logic is in `lipSyncCore.ts`, which has no Remotion import and can be unit-tested.

```tsx
import { AIRob } from "./AIRob";
import { useLipSyncMouth, useBlink } from "./lipSync";
import cues from "./voice-cues.json";

const Talking = () => {
  const mouth = useLipSyncMouth(cues, { rest: "closed", minHold: 2 });
  const blink = useBlink({ seed: 7 });
  return <AIRob expression="happy" mouth={mouth} blink={blink} />;
};
```

The included example is `AIRobTalking.tsx`, registered in `Root.tsx` / `index.ts`. It uses `sample-cues.json`, so it runs without audio. Commands:

- `npm run studio`: preview
- `npm run render`: render to `out/ai_rob_talking.mp4`
- To add audio, pass `audioSrc={staticFile("voice.wav")}` and `cues={yourCues}`.
- Expression and pose changes come from a `timeline` array, e.g. `[{ at: 0, expression: "happy" }, { at: 2, pose: "pointUp" }]`.

## 1. Getting timings

### Rhubarb Lip Sync (best quality, from a WAV)
Download it from https://github.com/DanielSWolf/rhubarb-lip-sync/releases, then run:

```bash
rhubarb -f json -o voice-cues.json voice.wav
# better accuracy if you have the script text:
rhubarb -f json --dialogFile script.txt -o voice-cues.json voice.wav
# basic shapes only (A–F + X):
rhubarb -f json --extendedShapes "" -o voice-cues.json voice.wav
```

Pass the JSON as-is (`{ mouthCues: [{ start, end, value }] }`).

### Phoneme timings (TTS visemes, Montreal Forced Aligner, Gentle, …)
Pass `[{ start, end, phoneme }]` in seconds, using ARPAbet (`AA1`, `IY`, `M`, `sil`, …). Stress digits and case are ignored.

### Word timings (TTS word boundaries, Whisper)
Pass `[{ start, end, word }]` in seconds. Each word is approximated by cycling open/mid/E/O shapes taken from its vowels. Short gaps between words (< 0.3 s) close the mouth, and longer gaps go to `rest`.

Whisper example:

```bash
whisper voice.wav --word_timestamps True --output_format json
```

```ts
const words = whisperJson.segments.flatMap((s: any) => s.words.map((w: any) => ({ start: w.start, end: w.end, word: w.word })));
```

ElevenLabs / Azure / Polly word or viseme timestamps can be mapped to the same shape.

## 2. Amplitude fallback (audio only, no transcript)

```tsx
const mouth = useAmplitudeMouth(staticFile("voice.wav"), { midThreshold: 0.12, openThreshold: 0.45, smoothing: 2 });
```

This uses `useAudioData` from `@remotion/media-utils` to compute per-frame RMS loudness, normalized to the clip's peak, and maps it to `closed` / `mid` / `open`. It returns `rest` while the audio loads.

Only call this hook when you actually have an audio source. If audio is optional, wrap it in a child component.

## 3. Options

`useLipSyncMouth(cues, options)` and `buildMouthTrack(...)` take:

| option | default | meaning |
|---|---|---|
| `offset` | `0` | seconds to shift cues; positive values move the mouth later |
| `minHold` | `2` | minimum frames per shape (anti-flicker); use 3 for calmer motion |
| `rest` | `"closed"` | mouth during silence (`"smile"` works well for a friendly idle) |
| `rhubarbMap` | see below | partial override, e.g. `{ B: "grin", X: "smile" }` |
| `arpabetMap` | see code | partial override, e.g. `{ AA: "grin" }`; use `"rest"` as a value to map to the rest mouth |
| `unknownMouth` | `"mid"` | mouth for unknown phonemes |
| `segmentSeconds` | `0.11` | word fallback: length of one shape inside a word |
| `closeGapSeconds` | `0.3` | word fallback: gaps shorter than this are `closed`, longer gaps go to `rest` |

Default Rhubarb map: A→closed, B→E, C→E, D→open, E→mid, F→O, G→mid, H→mid, X→rest.
ARPAbet groups: M/B/P→closed; AA/AE/AH/AY/AW→open; IY/IH/EH/EY and most consonants→E; UW/UH/OW/OY/AO/W/R→O; ER/F/V/L/HH/TH/DH→mid; sil/sp→rest.

`useBlink({ seed, minInterval: 2, maxInterval: 5, minDuration: 3, maxDuration: 4, doubleBlinkChance: 0.15, enabled })` is deterministic per seed, so renders are reproducible. Give each character its own seed.

`useAmplitudeMouth` options: `midThreshold`, `openThreshold`, `smoothing` (frames), `normalize`, `rest`, `minHold`, `offset`.

Pure functions you can test or use outside Remotion:

- `toCues`, `fromRhubarb`, `fromPhonemes`, `fromWords`
- `mouthAtTime`, `buildMouthTrack`, `applyMinHold`
- `blinkAtFrame`, `blinkSchedule`
- `buildAmplitudeTrack`, `levelToMouth`

Run the tests with `npm test`, typecheck with `npm run typecheck`, and render the verification strip with `npm run strip`.

## Real voiceover example (`AIRobVoiceover`)

`public/voiceover.mp3` + `public/voiceover-cues.json` were produced like this:

```bash
ffmpeg -i public/voiceover.mp3 -ac 1 -ar 16000 public/voiceover.wav
rhubarb -f json -d public/voiceover.txt public/voiceover.wav -o public/voiceover-cues.json
npm run render:voice   # -> out/ai_rob_voiceover.mp4
```

To use your own line: replace `voiceover.mp3` / `voiceover.txt`, rerun the two commands, and adjust `voiceTimeline` in `AIRobVoiceover.tsx` for poses.
