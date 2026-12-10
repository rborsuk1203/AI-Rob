import React from "react";
import { Composition } from "remotion";
import { AIRobTalking } from "./AIRobTalking";
import sampleCues from "./sample-cues.json";
import { AIRobVoiceover, voiceDuration } from "./AIRobVoiceover";

const FPS = 30;

export const RemotionRoot: React.FC = () => (
  <>
  <Composition
    id="AIRobTalking"
    component={AIRobTalking}
    fps={FPS}
    width={1080}
    height={1080}
    durationInFrames={Math.ceil((sampleCues.metadata.duration + 0.3) * FPS)}
    defaultProps={{ rest: "closed", blinkSeed: 7 }}
  />
  <Composition
    id="AIRobVoiceover"
    component={AIRobVoiceover}
    fps={FPS}
    width={1080}
    height={1080}
    durationInFrames={Math.ceil((voiceDuration + 0.4) * FPS)}
  />
  </>
);
