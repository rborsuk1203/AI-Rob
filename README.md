# AI Rob

A flat-cartoon presenter character ("AI Rob") as a single React SVG component, with Remotion lip-sync helpers.

![AI Rob asset sheet](asset_sheet.png)

## What's here

| File | What it is |
|---|---|
| `AIRob.tsx` | The character. Plain React SVG, no Remotion dependency. All colours live in `presenterLook`. |
| `lipSyncCore.ts` | Pure lip-sync / blink logic (Rhubarb, ARPAbet phonemes, word timings, loudness). |
| `lipSync.ts` | Remotion hooks: `useLipSyncMouth`, `useAmplitudeMouth`, `useBlink`. |
| `AIRobTalking.tsx` | Example composition driven by `sample-cues.json` (no audio needed). |
| `AIRobVoiceover.tsx` | Example composition with a real voiceover (`public/voiceover.mp3` + Rhubarb cues). |
| `Root.tsx`, `index.ts` | Remotion entry point registering both compositions. |
| `LIPSYNC.md` | Lip-sync usage guide. |
| `asset_sheet.png`, `asset_sheet_2x.png` | Every expression, pose and mouth shape. |
| `ai_rob_talking.mp4`, `ai_rob_voiceover.mp4` | Rendered example clips. |

## Usage

```tsx
import { AIRob } from "./AIRob";

<AIRob expression="happy" pose="pointUp" mouth="grin" />
```

- **expression**: neutral, happy, confused, overwhelmed, thinking, surprised
- **pose**: rest, pointUp, pointLeft, pointRight, present, celebrate, fingerToChin, handsOnFace
- **mouth**: closed, mid, open, E, O, smile, grin, neutral, frown
- Other props: `blink`, `look={{x, y}}`, `colors` (overrides `presenterLook`), `outlineWidth`, `width`, `height`, `style`, `viewBox`

## Commands

```bash
npm install
npm run typecheck      # TypeScript check
npm test               # lip-sync unit tests
npm run studio         # open Remotion Studio
npm run render         # out/ai_rob_talking.mp4 (sample cues, silent)
npm run render:voice   # out/ai_rob_voiceover.mp4 (with voiceover)
```

Regenerate the asset sheet (needs Python + Playwright):

```bash
npx esbuild sheet.tsx --bundle --platform=node --outfile=sheet.cjs && node sheet.cjs && python3 shot.py
```

See `LIPSYNC.md` for using your own voice recording.
