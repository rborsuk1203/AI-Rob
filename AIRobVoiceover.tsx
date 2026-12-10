import React from "react";
import { staticFile } from "remotion";
import { AIRobTalking, TimelineEntry } from "./AIRobTalking";
import { LipSyncInput } from "./lipSync";
import voiceCues from "./public/voiceover-cues.json";

/** "Hi, I'm AI Rob! Today we're going to build something cool together. Let's get started." */
export const voiceTimeline: TimelineEntry[] = [
  { at: 0, expression: "happy", pose: "rest" },
  { at: 0.9, expression: "happy", pose: "present" },      // "...AI Rob!"
  { at: 2.0, expression: "neutral", pose: "pointUp" },    // "Today we're going to build..."
  { at: 3.4, expression: "happy", pose: "rest" },         // "...something cool together."
  { at: 4.6, expression: "happy", pose: "celebrate" },    // "Let's get started."
];

export const voiceDuration = voiceCues.metadata.duration;

export const AIRobVoiceover: React.FC = () => (
  <AIRobTalking audioSrc={staticFile("voiceover.mp3")} cues={voiceCues as LipSyncInput} timeline={voiceTimeline} rest="smile" />
);
