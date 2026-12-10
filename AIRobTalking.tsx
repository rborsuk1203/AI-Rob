import React from "react";
import { AbsoluteFill, Audio, useCurrentFrame, useVideoConfig } from "remotion";
import { AIRob, Expression, Pose } from "./AIRob";
import { LipSyncInput, Mouth, useBlink, useLipSyncMouth } from "./lipSync";
import sampleCues from "./sample-cues.json";

/** One entry per change; each holds until the next entry's `at` (seconds). */
export interface TimelineEntry { at: number; expression?: Expression; pose?: Pose }

export const defaultTimeline: TimelineEntry[] = [
  { at: 0, expression: "happy", pose: "rest" },
  { at: 1.5, expression: "happy", pose: "present" },
  { at: 2.2, expression: "neutral", pose: "pointUp" },
  { at: 3.4, expression: "happy", pose: "celebrate" },
];

export type AIRobTalkingProps = {
  /** Optional voice track, e.g. staticFile("voice.wav"). Omit to animate from cues only. */
  audioSrc?: string;
  /** Rhubarb JSON, phoneme timings, word timings or MouthCue[]. Defaults to sample-cues.json. */
  cues?: LipSyncInput;
  timeline?: TimelineEntry[];
  /** Mouth during silence. */
  rest?: Mouth;
  blinkSeed?: number;
};

/** Latest timeline entry whose `at` <= t (missing fields fall back to earlier entries). */
export function timelineAt(timeline: TimelineEntry[], t: number): { expression: Expression; pose: Pose } {
  let expression: Expression = "neutral", pose: Pose = "rest";
  for (const e of [...timeline].sort((a, b) => a.at - b.at)) {
    if (e.at > t) break;
    if (e.expression) expression = e.expression;
    if (e.pose) pose = e.pose;
  }
  return { expression, pose };
}

export const AIRobTalking: React.FC<AIRobTalkingProps> = ({
  audioSrc, cues = sampleCues as LipSyncInput, timeline = defaultTimeline, rest = "closed", blinkSeed = 7,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const mouth = useLipSyncMouth(cues, { rest, minHold: 2 });
  const blink = useBlink({ seed: blinkSeed });
  const { expression, pose } = timelineAt(timeline, frame / fps);
  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg,#dfe8f7,#b9c9e6)", alignItems: "center", justifyContent: "flex-end" }}>
      {audioSrc ? <Audio src={audioSrc} /> : null}
      <AIRob expression={expression} pose={pose} mouth={mouth} blink={blink} width={880} height={1027} />
    </AbsoluteFill>
  );
};

export default AIRobTalking;
