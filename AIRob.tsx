import React, { useId } from "react";

/* ============================================================
   AI Rob — flat cartoon presenter for Remotion
   Every colour lives in `presenterLook`. Change it once, every video updates.
   Usage:  <AIRob expression="happy" pose="pointUp" mouth="grin" />
   ============================================================ */

export const presenterLook = {
  outline: "#1d1a24",
  skin: "#f1c6a2",
  skinShade: "#d9a27c",
  blush: "#ef9a8a",
  hair: "#b9bcc4",
  hairShade: "#8d919b",
  hairHighlight: "#dfe1e6",
  brow: "#a3a7b0",
  beard: "#cfd1d6",
  beardShade: "#9b9ea8",
  eyeWhite: "#ffffff",
  iris: "#6a3f20",
  irisLight: "#8d5a31",
  pupil: "#150f0c",
  mouthInside: "#5a1f2a",
  tongue: "#e6727f",
  teeth: "#ffffff",
  lip: "#d98378",
  sweat: "#8fd3f4",
  // shirt: classic videogame tee under an open flannel
  tee: "#2a2d3a",
  teeGraphic: "#7CFF6B",
  teeGraphicShadow: "#1f9e4a",
  flannelBase: "#34508a",
  flannelLine1: "#1c2b52",
  flannelLine2: "#c9794f",
  flannelLine3: "#9db4e0",
  cuff: "#26396a",
} as const;

export type PresenterLook = { [K in keyof typeof presenterLook]: string };
export type Expression = "neutral" | "happy" | "confused" | "overwhelmed" | "thinking" | "surprised";
export type Pose = "rest" | "pointUp" | "pointLeft" | "pointRight" | "present" | "celebrate" | "fingerToChin" | "handsOnFace";
export type Mouth = "closed" | "mid" | "open" | "E" | "O" | "smile" | "grin" | "neutral" | "frown";

export interface AIRobProps {
  expression?: Expression;
  pose?: Pose;
  /** lip-sync viseme; if omitted the expression's default mouth is used */
  mouth?: Mouth;
  blink?: boolean;
  /** eye direction, -1..1 */
  look?: { x?: number; y?: number };
  /** override any colours */
  colors?: Partial<PresenterLook>;
  outlineWidth?: number;
  viewBox?: string;
  style?: React.CSSProperties;
  width?: number | string;
  height?: number | string;
}

type EX = {
  open: number; iris: number; look: [number, number]; squint: number;
  browL: [number, number]; browR: [number, number]; // [dy, innerDownAngle]
  mouth: Mouth; tilt: number; blush?: boolean; sweat?: boolean;
};
const EXPR: Record<Expression, EX> = {
  neutral:     { open: 16, iris: 10, look: [0, 0], squint: 0, browL: [0, 0], browR: [0, 0], mouth: "neutral", tilt: 0 },
  happy:       { open: 16, iris: 10, look: [0, 0], squint: 1, browL: [-7, -4], browR: [-7, -4], mouth: "grin", tilt: 0, blush: true },
  confused:    { open: 16, iris: 9, look: [0.5, -0.2], squint: 0, browL: [-14, -12], browR: [5, 14], mouth: "frown", tilt: -5 },
  overwhelmed: { open: 21, iris: 7, look: [0, 0], squint: 0, browL: [-14, -20], browR: [-14, -20], mouth: "E", tilt: 0, sweat: true },
  thinking:    { open: 15, iris: 10, look: [0.8, -0.9], squint: 0, browL: [-13, -6], browR: [3, 8], mouth: "closed", tilt: 4 },
  surprised:   { open: 23, iris: 8, look: [0, 0], squint: 0, browL: [-18, -3], browR: [-18, -3], mouth: "O", tilt: 0 },
};

/* ---------- hands (local coords: fingers up, wrist at y=+30) ---------- */
const Hand: React.FC<{ kind: "point" | "fist" | "open"; L: PresenterLook; ow: number }> = ({ kind, L, ow }) => {
  const s = { stroke: L.outline, strokeWidth: ow, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const cuff = (
    <g>
      <rect x={-40} y={24} width={80} height={30} rx={8} fill={L.cuff} {...s} />
      <path d="M -40 36 H 40" stroke={L.flannelLine1} strokeWidth={3} />
    </g>
  );
  if (kind === "open") {
    const fingers = [[-32, 44], [-16, 52], [0, 48], [16, 38]];
    return (
      <g>
        {cuff}
        <ellipse cx={-37} cy={6} rx={13} ry={23} transform="rotate(-32 -37 6)" fill={L.skin} {...s} />
        {fingers.map(([x, h], i) => (
          <rect key={i} x={x} y={-28 - h} width={16} height={h + 20} rx={8} fill={L.skin} {...s} />
        ))}
        <rect x={-32} y={-30} width={64} height={62} rx={16} fill={L.skin} {...s} />
        {/* cover finger-base seams, then add palm detail */}
        <path d="M -14 -30 V -20 M 2 -30 V -20 M 18 -30 V -20" stroke={L.outline} strokeWidth={ow - 2} fill="none" strokeLinecap="round" />
        <path d="M -20 8 Q 0 20 22 4" stroke={L.skinShade} strokeWidth={4} fill="none" strokeLinecap="round" />
        <path d="M 24 10 Q 30 20 24 28" stroke={L.skinShade} strokeWidth={5} fill="none" strokeLinecap="round" />
      </g>
    );
  }
  const isPoint = kind === "point";
  return (
    <g>
      {isPoint && (
        <g>
          <rect x={-34} y={-100} width={22} height={86} rx={11} fill={L.skin} {...s} />
          <path d="M -34 -58 H -12" stroke={L.skinShade} strokeWidth={4} strokeLinecap="round" />
          <path d="M -30 -92 Q -23 -97 -16 -92" stroke={L.skinShade} strokeWidth={0} fill="none" />
        </g>
      )}
      <rect x={-34} y={-24} width={68} height={56} rx={16} fill={L.skin} {...s} />
      {/* curled-finger knuckles on top */}
      {(isPoint ? [-4.5, 10.5, 25.5] : [-25.5, -8.5, 8.5, 25.5]).map((cx, i) => (
        <rect key={i} x={cx - (isPoint ? 8 : 9)} y={-32} width={isPoint ? 16 : 18} height={30} rx={8} fill={L.skin} {...s} />
      ))}
      {/* front of the curled fingers */}
      <path d="M -8 -4 Q 14 6 34 -2" stroke={L.outline} strokeWidth={ow - 1} fill="none" strokeLinecap="round" />
      {(isPoint ? [3, 18] : [-17, 0, 17]).map((x, i) => (
        <path key={i} d={`M ${x} -6 V 12`} stroke={L.outline} strokeWidth={ow - 2} strokeLinecap="round" />
      ))}
      {/* thumb folded across, on the same side as the index finger */}
      <ellipse cx={-10} cy={15} rx={24} ry={12} transform="rotate(12 -10 15)" fill={L.skin} {...s} />
      <path d="M -26 14 Q -12 20 4 18" stroke={L.skinShade} strokeWidth={3} fill="none" strokeLinecap="round" />
      {cuff}
    </g>
  );
};

/* ---------- poses ---------- */
type Arm = { path: [number, number][]; hand?: { kind: "point" | "fist" | "open"; x: number; y: number; rot: number; flip?: boolean } };
const mirror = (a: Arm): Arm => ({
  path: a.path.map(([x, y]) => [600 - x, y] as [number, number]),
  hand: a.hand && { ...a.hand, x: 600 - a.hand.x, rot: -a.hand.rot, flip: !a.hand.flip },
});
const restL: Arm = { path: [[150, 585], [112, 745]] };
const restR = mirror(restL);
// hands on the viewer-right use unflipped hand (thumb toward the head)
const POSES: Record<Pose, { L: Arm; R: Arm }> = {
  rest: { L: restL, R: restR },
  pointUp: { L: restL, R: { path: [[445, 590], [520, 690], [508, 490]], hand: { kind: "point", x: 505, y: 452, rot: 6 } } },
  pointLeft: { L: { path: [[230, 640], [160, 590], [130, 578]], hand: { kind: "point", x: 100, y: 576, rot: -90, flip: true } }, R: restR },
  pointRight: { L: restL, R: { path: [[370, 640], [440, 590], [470, 578]], hand: { kind: "point", x: 500, y: 576, rot: 90 } } },
  present: { L: restL, R: { path: [[450, 585], [545, 675], [505, 500]], hand: { kind: "open", x: 512, y: 470, rot: 18 } } },
  celebrate: {
    L: { path: [[160, 590], [62, 650], [76, 420]], hand: { kind: "fist", x: 76, y: 392, rot: -8, flip: true } },
    R: { path: [[440, 590], [538, 650], [524, 420]], hand: { kind: "fist", x: 524, y: 392, rot: 8 } },
  },
  fingerToChin: { L: restL, R: { path: [[450, 585], [505, 690], [431, 535]], hand: { kind: "point", x: 410, y: 512, rot: -38 } } },
  handsOnFace: {
    L: { path: [[160, 590], [95, 690], [196, 432]], hand: { kind: "open", x: 204, y: 400, rot: 10, flip: true } },
    R: { path: [[440, 590], [505, 690], [404, 432]], hand: { kind: "open", x: 396, y: 400, rot: -10 } },
  },
};

/* ---------- mouths (centred at 300,392) ---------- */
const Mouths: React.FC<{ m: Mouth; L: PresenterLook; ow: number }> = ({ m, L, ow }) => {
  const s = { stroke: L.outline, strokeWidth: ow, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const line = { stroke: L.outline, strokeWidth: ow + 1, fill: "none", strokeLinecap: "round" as const };
  switch (m) {
    case "closed":
      return (<g><path d="M 272 387 Q 300 397 328 387 Q 300 381 272 387 Z" fill={L.lip} {...s} strokeWidth={ow - 1} /></g>);
    case "neutral":
      return <path d="M 276 388 L 324 388" {...line} />;
    case "mid":
      return (<g><ellipse cx={300} cy={394} rx={21} ry={9} fill={L.mouthInside} {...s} /><path d="M 288 399 Q 300 394 312 399" stroke={L.tongue} strokeWidth={5} fill="none" strokeLinecap="round" /></g>);
    case "open":
      return (<g>
        <path d="M 272 382 Q 300 376 328 382 Q 330 418 300 420 Q 270 418 272 382 Z" fill={L.mouthInside} {...s} />
        <path d="M 276 384 Q 300 379 324 384 L 322 392 Q 300 388 278 392 Z" fill={L.teeth} />
        <ellipse cx={300} cy={412} rx={15} ry={7} fill={L.tongue} />
        <path d="M 272 382 Q 300 376 328 382 Q 330 418 300 420 Q 270 418 272 382 Z" fill="none" {...s} />
      </g>);
    case "E":
      return (<g>
        <rect x={262} y={382} width={76} height={20} rx={9} fill={L.mouthInside} {...s} />
        <rect x={266} y={385} width={68} height={9} rx={4} fill={L.teeth} />
        <path d="M 300 385 V 394" stroke={L.outline} strokeWidth={2} />
        <rect x={262} y={382} width={76} height={20} rx={9} fill="none" {...s} />
      </g>);
    case "O":
      return (<g><ellipse cx={300} cy={396} rx={15} ry={20} fill={L.mouthInside} {...s} /><ellipse cx={300} cy={406} rx={8} ry={6} fill={L.tongue} /><ellipse cx={300} cy={396} rx={15} ry={20} fill="none" {...s} /></g>);
    case "smile":
      return (<g><path d="M 262 382 Q 300 416 338 382" {...line} /><path d="M 259 378 L 263 386 M 341 378 L 337 386" stroke={L.outline} strokeWidth={4} strokeLinecap="round" /></g>);
    case "grin":
      return (<g>
        <path d="M 258 379 Q 300 389 342 379 Q 338 420 300 422 Q 262 420 258 379 Z" fill={L.mouthInside} {...s} />
        <path d="M 262 381 Q 300 391 338 381 Q 337 396 332 399 Q 300 404 268 399 Q 263 396 262 381 Z" fill={L.teeth} />
        <path d="M 280 399 Q 300 408 320 399 Q 322 414 300 417 Q 278 414 280 399 Z" fill={L.tongue} />
        <path d="M 258 379 Q 300 389 342 379 Q 338 420 300 422 Q 262 420 258 379 Z" fill="none" {...s} />
        <path d="M 300 383 V 400" stroke={L.skinShade} strokeWidth={0} />
      </g>);
    case "frown":
      return <path d="M 274 396 Q 300 380 326 396" {...line} />;
  }
};

/* ---------- component ---------- */
export const AIRob: React.FC<AIRobProps> = ({
  expression = "happy", pose = "rest", mouth, blink = false, look, colors,
  outlineWidth = 6, viewBox = "0 0 600 700", style, width, height,
}) => {
  const L = { ...presenterLook, ...colors } as PresenterLook;
  const ow = outlineWidth;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const ex = EXPR[expression];
  const mth = mouth ?? ex.mouth;
  const P = POSES[pose];
  const s = { stroke: L.outline, strokeWidth: ow, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const lx = (look?.x ?? 0) + ex.look[0];
  const ly = (look?.y ?? 0) + ex.look[1];

  const Eye = ({ cx, cy, side }: { cx: number; cy: number; side: -1 | 1 }) => {
    const ry = ex.open;
    const id = `${uid}e${side}`;
    const ix = cx + Math.max(-1, Math.min(1, lx)) * 7, iy = cy + Math.max(-1, Math.min(1, ly)) * 6;
    if (blink) return <path d={`M ${cx - 22} ${cy + 2} Q ${cx} ${cy + 12} ${cx + 22} ${cy + 2}`} stroke={L.outline} strokeWidth={ow} fill="none" strokeLinecap="round" />;
    const eyePath = `M ${cx - 22} ${cy} Q ${cx} ${cy - ry * 1.5} ${cx + 22} ${cy} Q ${cx} ${cy + ry * 1.3} ${cx - 22} ${cy} Z`;
    return (
      <g>
        <clipPath id={id}><path d={eyePath} /></clipPath>
        <path d={eyePath} fill={L.eyeWhite} />
        <g clipPath={`url(#${id})`}>
          <circle cx={ix} cy={iy} r={ex.iris + 1} fill={L.iris} />
          <circle cx={ix} cy={iy + 3} r={ex.iris - 3} fill={L.irisLight} opacity={0.7} />
          <circle cx={ix} cy={iy} r={Math.max(3.5, ex.iris - 5)} fill={L.pupil} />
          <circle cx={ix - 3} cy={iy - 4} r={2.6} fill="#fff" />
          {/* upper-lid shadow */}
          <path d={`M ${cx - 24} ${cy - 2} Q ${cx} ${cy - ry * 1.5 - 2} ${cx + 24} ${cy - 2} L ${cx + 24} ${cy - ry - 4} L ${cx - 24} ${cy - ry - 4} Z`} fill={L.skinShade} opacity={0.0} />
        </g>
        <path d={eyePath} fill="none" {...s} strokeWidth={ow - 1} />
        {ex.squint > 0 && (
          <g>
            <path d={`M ${cx - 25} ${cy + 9} Q ${cx} ${cy - 11} ${cx + 25} ${cy + 9} L ${cx + 25} ${cy + 30} L ${cx - 25} ${cy + 30} Z`} fill={L.skin} />
            <path d={`M ${cx - 24} ${cy + 8} Q ${cx} ${cy - 11} ${cx + 24} ${cy + 8}`} stroke={L.outline} strokeWidth={ow - 1} fill="none" strokeLinecap="round" />
          </g>
        )}
        {/* upper lid thick line */}
        <path d={`M ${cx - 23} ${cy} Q ${cx} ${cy - ry * 1.5 - 1} ${cx + 23} ${cy}`} stroke={L.outline} strokeWidth={ow + 1.5} fill="none" strokeLinecap="round" />
      </g>
    );
  };

  const Brow = ({ cx, cy, side, d }: { cx: number; cy: number; side: -1 | 1; d: [number, number] }) => {
    const ang = d[1] * (side === -1 ? 1 : -1);
    return (
      <g transform={`translate(${cx} ${cy + d[0]}) rotate(${ang})`}>
        <path d="M -27 4 Q -4 -10 28 -2" stroke={L.outline} strokeWidth={17} fill="none" strokeLinecap="round" />
        <path d="M -27 4 Q -4 -10 28 -2" stroke={L.brow} strokeWidth={9} fill="none" strokeLinecap="round" />
        <path d="M -12 -2 L -9 -6 M 4 -5 L 6 -9 M 17 -5 L 19 -8" stroke={L.beardShade} strokeWidth={2} strokeLinecap="round" />
      </g>
    );
  };

  const plaid = `${uid}plaid`;
  const armEl = (a: Arm, key: string) => {
    const pts = a.path.map((p) => p.join(",")).join(" ");
    return (
      <g key={key}>
        <polyline points={pts} fill="none" stroke={L.outline} strokeWidth={72} strokeLinejoin="round" strokeLinecap="round" />
        <polyline points={pts} fill="none" stroke={`url(#${plaid})`} strokeWidth={60} strokeLinejoin="round" strokeLinecap="round" />
        <polyline points={pts} fill="none" stroke={L.flannelLine1} strokeWidth={3} opacity={0.0} />
      </g>
    );
  };
  const handEl = (a: Arm, key: string) =>
    a.hand ? (
      <g key={key} transform={`translate(${a.hand.x} ${a.hand.y}) rotate(${a.hand.rot}) ${a.hand.flip ? "scale(-1 1)" : ""}`}>
        <Hand kind={a.hand.kind} L={L} ow={ow} />
      </g>
    ) : null;

  const invader = [
    "00100000100", "00010001000", "00111111100", "01101110110",
    "11111111111", "10111111101", "10100000101", "00011011000",
  ];
  const cell = 9, ix0 = 300 - (11 * cell) / 2, iy0 = 592;

  return (
    <svg viewBox={viewBox} width={width} height={height} style={style} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id={plaid} width={44} height={44} patternUnits="userSpaceOnUse" patternTransform="rotate(0)">
          <rect width={44} height={44} fill={L.flannelBase} />
          <rect x={0} y={0} width={14} height={44} fill={L.flannelLine1} opacity={0.55} />
          <rect x={0} y={0} width={44} height={14} fill={L.flannelLine1} opacity={0.55} />
          <rect x={30} y={0} width={3} height={44} fill={L.flannelLine2} opacity={0.9} />
          <rect x={0} y={30} width={44} height={3} fill={L.flannelLine2} opacity={0.9} />
          <rect x={20} y={0} width={1.5} height={44} fill={L.flannelLine3} opacity={0.6} />
          <rect x={0} y={20} width={44} height={1.5} fill={L.flannelLine3} opacity={0.6} />
        </pattern>
      </defs>
      <g transform="translate(30 62) scale(0.9)">
        {/* ===== torso: videogame tee + open flannel ===== */}
        <path d="M 60 760 C 60 640 100 545 215 505 L 385 505 C 500 545 540 640 540 760 Z" fill={L.tee} {...s} />
        {/* pixel invader */}
        <g>
          {invader.map((row, r) => row.split("").map((c, i) => c === "1" ? (
            <g key={`${r}-${i}`}>
              <rect x={ix0 + i * cell + 2.5} y={iy0 + r * cell + 2.5} width={cell} height={cell} fill={L.teeGraphicShadow} />
            </g>) : null))}
          {invader.map((row, r) => row.split("").map((c, i) => c === "1" ? (
            <rect key={`b${r}-${i}`} x={ix0 + i * cell} y={iy0 + r * cell} width={cell} height={cell} fill={L.teeGraphic} />) : null))}
        </g>
        {/* flannel panels */}
        <path d="M 60 760 C 60 640 100 545 215 505 L 252 495 L 262 548 L 222 760 Z" fill={`url(#${plaid})`} {...s} />
        <path d="M 540 760 C 540 640 500 545 385 505 L 348 495 L 338 548 L 378 760 Z" fill={`url(#${plaid})`} {...s} />
        {/* neck + neckline */}
        <path d="M 252 400 H 348 V 505 Q 300 552 252 505 Z" fill={L.skin} {...s} />
        <path d="M 252 505 Q 300 552 348 505" fill="none" stroke={L.tee} strokeWidth={9} strokeLinecap="round" />
        <path d="M 252 505 Q 300 552 348 505" fill="none" stroke={L.outline} strokeWidth={3} strokeLinecap="round" transform="translate(0 6)" />
        <path d="M 256 450 Q 300 490 344 450 V 500 Q 300 540 256 500 Z" fill={L.skinShade} opacity={0.55} />
        {/* collar flaps */}
        <path d="M 252 494 L 214 506 L 228 556 L 268 540 Z" fill={L.flannelBase} {...s} />
        <path d="M 348 494 L 386 506 L 372 556 L 332 540 Z" fill={L.flannelBase} {...s} />
        <path d="M 252 494 L 214 506 L 228 556 L 268 540 Z" fill={`url(#${plaid})`} {...s} />
        <path d="M 348 494 L 386 506 L 372 556 L 332 540 Z" fill={`url(#${plaid})`} {...s} />

        {/* ===== arms ===== */}
        {armEl(P.L, "aL")}
        {armEl(P.R, "aR")}

        {/* ===== head ===== */}
        <g transform={`rotate(${ex.tilt} 300 440)`}>
          {/* ears */}
          <ellipse cx={187} cy={290} rx={17} ry={30} fill={L.skin} {...s} />
          <ellipse cx={413} cy={290} rx={17} ry={30} fill={L.skin} {...s} />
          <path d="M 184 278 Q 192 290 184 304 M 416 278 Q 408 290 416 304" stroke={L.skinShade} strokeWidth={4} fill="none" strokeLinecap="round" />
          {/* face */}
          <path d="M 300 122 C 382 122 413 190 413 270 C 413 352 372 430 300 434 C 228 430 187 352 187 270 C 187 190 218 122 300 122 Z" fill={L.skin} {...s} />
          {/* shading: cheeks / jaw side */}
          <path d="M 200 300 C 205 365 240 415 290 428 C 235 425 196 365 192 300 Z" fill={L.skinShade} opacity={0.55} />
          <path d="M 400 300 C 395 365 360 415 310 428 C 365 425 404 365 408 300 Z" fill={L.skinShade} opacity={0.55} />
          {ex.blush && (<g fill={L.blush} opacity={0.55}><ellipse cx={226} cy={338} rx={22} ry={13} /><ellipse cx={374} cy={338} rx={22} ry={13} /></g>)}
          {/* forehead lines + crow's feet */}
          <path d="M 262 222 Q 300 214 338 222" stroke={L.skinShade} strokeWidth={4} fill="none" strokeLinecap="round" />
          <path d="M 216 290 L 204 284 M 216 300 L 202 302 M 384 290 L 396 284 M 384 300 L 398 302" stroke={L.skinShade} strokeWidth={3} strokeLinecap="round" />
          {/* eyes + brows */}
          <Eye cx={250} cy={290} side={-1} />
          <Eye cx={350} cy={290} side={1} />
          <Brow cx={250} cy={254} side={-1} d={ex.browL} />
          <Brow cx={350} cy={254} side={1} d={ex.browR} />
          {/* nose */}
          <path d="M 300 292 Q 286 336 282 346 Q 300 362 318 346" stroke={L.outline} strokeWidth={ow - 1} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 306 300 Q 316 330 316 340 L 306 346 Z" fill={L.skinShade} opacity={0.6} />
          {/* smile lines */}
          <path d="M 262 352 Q 248 380 262 404 M 338 352 Q 352 380 338 404" stroke={L.skinShade} strokeWidth={4} fill="none" strokeLinecap="round" />
          {/* connected beard: moustache joins the chin beard down each side of the mouth */}
          <g stroke={L.outline} strokeWidth={ow * 2} strokeLinejoin="round">
            <path d="M 258 416 C 278 410 322 410 342 416 C 352 436 338 458 300 460 C 262 458 248 436 258 416 Z" fill={L.outline} />
            <path d="M 242 362 C 236 384 240 404 256 422 L 262 414 C 252 400 250 384 252 368 Z" fill={L.outline} />
            <path d="M 358 362 C 364 384 360 404 344 422 L 338 414 C 348 400 350 384 348 368 Z" fill={L.outline} />
            <path d="M 240 366 C 252 350 282 352 300 362 C 318 352 348 350 360 366 C 346 380 320 374 300 370 C 280 374 254 380 240 366 Z" fill={L.outline} />
          </g>
          <path d="M 258 416 C 278 410 322 410 342 416 C 352 436 338 458 300 460 C 262 458 248 436 258 416 Z" fill={L.beard} />
          <path d="M 242 362 C 236 384 240 404 256 422 L 262 414 C 252 400 250 384 252 368 Z" fill={L.beard} />
          <path d="M 358 362 C 364 384 360 404 344 422 L 338 414 C 348 400 350 384 348 368 Z" fill={L.beard} />
          <path d="M 266 446 Q 300 456 334 446 Q 328 458 300 459 Q 272 458 266 446 Z" fill={L.beardShade} opacity={0.6} />
                    <path d="M 276 432 l 3 6 M 292 438 l 2 6 M 308 438 l -2 6 M 324 432 l -3 6" stroke={L.beardShade} strokeWidth={2.5} strokeLinecap="round" />
          {/* mouth */}
          <Mouths m={mth} L={L} ow={ow} />
          {/* moustache (fill over the mouth top, lower edge re-outlined) */}
          <path d="M 240 366 C 252 350 282 352 300 362 C 318 352 348 350 360 366 C 346 380 320 374 300 370 C 280 374 254 380 240 366 Z" fill={L.beard} />
          <path d="M 256 374 C 272 377 288 372 300 370 C 312 372 328 377 344 374" stroke={L.outline} strokeWidth={ow - 1} fill="none" strokeLinecap="round" />
          <path d="M 300 360 V 370" stroke={L.outline} strokeWidth={3} />
          <path d="M 258 366 q 10 -6 20 -2 M 322 364 q 10 -4 20 2" stroke={L.beardShade} strokeWidth={3} fill="none" strokeLinecap="round" />
          {/* hair: short military flat-top */}
          <path d="M 188 262 C 180 170 206 114 252 104 L 348 104 C 394 114 420 170 412 262 L 402 238 C 396 198 360 176 300 175 C 240 176 204 198 198 238 Z" fill={L.hair} {...s} />
          <path d="M 214 150 C 232 124 262 116 290 116 L 330 116 C 352 120 372 132 384 150 C 350 138 330 134 300 134 C 262 134 236 140 214 150 Z" fill={L.hairHighlight} opacity={0.8} />
          <path d="M 200 236 C 206 204 236 184 270 178 C 236 190 214 208 208 244 Z" fill={L.hairShade} opacity={0.7} />
          <path d="M 400 236 C 394 204 364 184 330 178 C 364 190 386 208 392 244 Z" fill={L.hairShade} opacity={0.7} />
          <path d="M 236 112 l 2 12 M 262 108 l 1 12 M 290 107 l 0 12 M 318 107 l 0 12 M 346 108 l -1 12 M 372 114 l -3 12 M 208 150 l 6 8 M 392 150 l -6 8" stroke={L.hairShade} strokeWidth={3} strokeLinecap="round" />
          {/* hairline shadow on forehead */}
          <path d="M 206 240 C 214 204 250 186 300 186 C 350 186 386 204 394 240 C 380 206 346 192 300 192 C 254 192 220 206 206 240 Z" fill={L.skinShade} opacity={0.5} />
          {/* sweat */}
          {ex.sweat && (
            <g fill={L.sweat} stroke={L.outline} strokeWidth={ow - 2} strokeLinejoin="round">
              <path d="M 402 196 Q 420 226 402 240 Q 384 226 402 196 Z" />
              <path d="M 196 216 Q 210 240 196 252 Q 182 240 196 216 Z" transform="translate(0 4) scale(1)" />
            </g>
          )}
        </g>

        {/* ===== hands (on top of everything) ===== */}
        {handEl(P.L, "hL")}
        {handEl(P.R, "hR")}
      </g>
    </svg>
  );
};

export default AIRob;
