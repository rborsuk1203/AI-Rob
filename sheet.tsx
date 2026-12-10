import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "fs";
import { AIRob, Expression, Pose, Mouth } from "./AIRob";

const E: Expression[] = ["neutral","happy","confused","overwhelmed","thinking","surprised"];
const P: [Pose, Expression][] = [["rest","happy"],["pointUp","happy"],["pointLeft","happy"],["pointRight","happy"],["present","happy"],["celebrate","happy"],["fingerToChin","thinking"],["handsOnFace","overwhelmed"]];
const M: Mouth[] = ["closed","mid","open","E","O","smile","grin","neutral","frown"];
const card = (svg: string, label: string, w: number, h: number) =>
  `<div class="c"><div class="f" style="width:${w}px;height:${h}px">${svg}</div><div class="l">${label}</div></div>`;
const out: string[] = [];
out.push(`<h2>EXPRESSIONS</h2><div class="row">` + E.map(e => card(renderToStaticMarkup(<AIRob expression={e} pose="rest" width={220} height={257} />), e, 220, 257)).join("") + `</div>`);
out.push(`<h2>POSES</h2><div class="row">` + P.map(([p,e]) => card(renderToStaticMarkup(<AIRob expression={e} pose={p} width={220} height={257} />), p, 220, 257)).join("") + `</div>`);
out.push(`<h2>MOUTH SHAPES (lip-sync)</h2><div class="row">` + M.map(m => card(renderToStaticMarkup(<AIRob expression="happy" mouth={m} viewBox="150 100 300 360" width={190} height={228} />), m, 190, 228)).join("") + `</div>`);
fs.writeFileSync("sheet.html", `<html><head><style>body{margin:0;background:#eef1f7;font-family:Arial;padding:24px;width:1800px}
h2{margin:18px 0 8px;color:#2a2d3a;letter-spacing:2px}.row{display:flex;flex-wrap:wrap;gap:14px}
.c{background:#fff;border:2px solid #cfd5e3;border-radius:12px;padding:8px;text-align:center}.f{background:#dfe8f7;border-radius:8px;overflow:hidden}
.l{font-weight:bold;margin-top:6px;color:#2a2d3a}</style></head><body><h1>AI ROB — Asset Sheet</h1>${out.join("")}</body></html>`);
