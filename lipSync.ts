/**
 * Remotion hooks that drive AI Rob's `mouth` and `blink` props.
 * All pure logic lives in ./lipSyncCore.ts (re-exported here) so it can be tested without Remotion.
 */
import { useMemo } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { useAudioData } from "@remotion/media-utils";
import {
  AmplitudeOptions, BlinkOptions, LipSyncInput, Mouth, ToCuesOptions, TrackOptions,
  blinkAtFrame, buildAmplitudeTrack, buildMouthTrack, toCues,
} from "./lipSyncCore";

export * from "./lipSyncCore";

export type LipSyncOptions = TrackOptions & ToCuesOptions;

/**
 * Current mouth for the cues (Rhubarb JSON, phoneme timings, word timings or MouthCue[]).
 * Options: `offset` (s), `minHold` (frames, default 2), `rest` (default "closed"),
 * `rhubarbMap` / `arpabetMap` / `unknownMouth` overrides, word options.
 * Pass memoized/static options objects for best performance (maps are compared by reference).
 */
export function useLipSyncMouth(cues: LipSyncInput, options: LipSyncOptions = {}): Mouth {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { offset, minHold, rest, rhubarbMap, arpabetMap, unknownMouth, segmentSeconds, closeGapSeconds } = options;
  const track = useMemo(() => {
    const normalized = toCues(cues, { rhubarbMap, arpabetMap, unknownMouth, segmentSeconds, closeGapSeconds });
    return buildMouthTrack(normalized, fps, durationInFrames, { offset, minHold, rest });
  }, [cues, fps, durationInFrames, offset, minHold, rest, rhubarbMap, arpabetMap, unknownMouth, segmentSeconds, closeGapSeconds]);
  return track[Math.min(Math.max(frame, 0), track.length - 1)] ?? rest ?? "closed";
}

/**
 * Amplitude fallback (no transcript): loudness of `audioSrc` → closed / mid / open.
 * Returns `rest` while the audio is loading. `audioSrc` must be a real URL (e.g. `staticFile("voice.wav")`);
 * if you might not have audio, render a child component that calls this hook only when you do.
 * Analyses the first channel; `midThreshold`/`openThreshold` are on normalized (0–1) loudness.
 */
export function useAmplitudeMouth(audioSrc: string, options: AmplitudeOptions = {}): Mouth {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const audio = useAudioData(audioSrc);
  const { midThreshold, openThreshold, smoothing, normalize, rest, minHold, offset } = options;
  const track = useMemo(() => {
    if (!audio) return null;
    return buildAmplitudeTrack(audio.channelWaveforms[0], audio.sampleRate, fps, durationInFrames,
      { midThreshold, openThreshold, smoothing, normalize, rest, minHold, offset });
  }, [audioSrc, audio, fps, durationInFrames, midThreshold, openThreshold, smoothing, normalize, rest, minHold, offset]);
  if (!track) return rest ?? "closed";
  return track[Math.min(Math.max(frame, 0), track.length - 1)];
}

/** Deterministic natural blinking (every ~2–5 s, 3–4 frames). Returns the `blink` prop. */
export function useBlink(options: BlinkOptions = {}): boolean {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return blinkAtFrame(frame, fps, options);
}
