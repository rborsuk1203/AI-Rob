/* Renders lipsync_strip.html: AI Rob at evenly spaced times across sample-cues.json, via the pure functions. */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "fs";
import { AIRob } from "./AIRob";
import { blinkAtFrame, buildMouthTrack, RhubarbJson, toCues } from "./lipSyncCore";
import { defaultTimeline, timelineAt } from "./AIRobTalking";

const FPS = 30, N = 12;
const sample: RhubarbJson = JSON.parse(fs.readFileSync("sample-cues.json", "utf8"));
const dur = sample.metadata!.duration!;
const frames = Math.ceil((dur + 0.3) * FPS);
const track = buildMouthTrack(toCues(sample), FPS, frames, { minHold: 2 });
const raw = (t: number) => sample.mouthCues.find(c => t >= c.start && t < c.end)?.value ?? "-";

const cards = Array.from({ length: N }, (_, i) => {
  const t = 0.15 + (i * (dur - 0.3)) / (N - 1);
  const f = Math.round(t * FPS);
  const { expression } = timelineAt(defaultTimeline, t);
  const blink = blinkAtFrame(f, FPS, { seed: 7 });
  const svg = renderToStaticMarkup(<AIRob expression={expression} mouth={track[f]} blink={blink} viewBox="165 140 270 330" width={200} height={244} />);
  return `<div class="c"><div class="f">${svg}</div><div class="t">t=${t.toFixed(2)}s · f${f}</div>` +
    `<div class="m">${track[f]}</div><div class="r">rhubarb ${raw(f / FPS)} · ${expression}${blink ? " · blink" : ""}</div></div>`;
});
fs.writeFileSync("lipsync_strip.html", `<html><head><style>body{margin:0;background:#eef1f7;font-family:Arial;padding:20px;width:1400px}
.row{display:flex;flex-wrap:wrap;gap:10px}.c{background:#fff;border:2px solid #cfd5e3;border-radius:10px;padding:6px;text-align:center;width:200px}
.f{background:#dfe8f7;border-radius:8px;overflow:hidden;height:244px}.t{font-size:13px;color:#555;margin-top:4px}.m{font-weight:bold;font-size:20px;color:#1d3d8f}
.r{font-size:12px;color:#777}</style></head><body><h2 style="margin:0 0 10px">AI Rob lip-sync strip — sample-cues.json (“Hi! I'm AI Rob. Let's build something cool.”), 30 fps, minHold 2</h2>
<div class="row">${cards.join("")}</div></body></html>`);
console.log("wrote lipsync_strip.html", track.length, "frames");
