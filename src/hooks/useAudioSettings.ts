import { useCallback, useEffect, useState } from "react";
import {
  setCrossfadeDuration,
  setDuckingEnabled,
  setMasterVolume,
  setMuted,
  subscribeAudioEngine,
  type AudioEngineState,
} from "@/stores/audioEngine";

const VOLUME_KEY = "mester-audio-volume";
const MUTED_KEY = "mester-audio-muted";
const CROSSFADE_KEY = "mester-audio-crossfade-ms";
const DUCKING_KEY = "mester-audio-ducking";
const DEFAULT_VOLUME = 0.7;
const DEFAULT_CROSSFADE_MS = 700;

function readVolume(): number {
  try {
    const stored = globalThis.localStorage?.getItem(VOLUME_KEY);
    const parsed = stored === null || stored === undefined ? NaN : Number(stored);
    if (Number.isFinite(parsed)) {
      return Math.min(1, Math.max(0, parsed));
    }
  } catch {
  }

  return DEFAULT_VOLUME;
}

function readMuted(): boolean {
  try {
    return globalThis.localStorage?.getItem(MUTED_KEY) === "true";
  } catch {
    return false;
  }
}

function readCrossfadeMs(): number {
  try {
    const stored = globalThis.localStorage?.getItem(CROSSFADE_KEY);
    const parsed = stored === null || stored === undefined ? NaN : Number(stored);
    if (Number.isFinite(parsed)) {
      return Math.min(4000, Math.max(0, parsed));
    }
  } catch {
  }

  return DEFAULT_CROSSFADE_MS;
}

function readDucking(): boolean {
  try {
    const stored = globalThis.localStorage?.getItem(DUCKING_KEY);
    return stored === null || stored === undefined ? true : stored === "true";
  } catch {
    return true;
  }
}

export interface AudioSettings {
  volume: number;
  muted: boolean;
  crossfadeMs: number;
  duckingEnabled: boolean;
  setVolume: (volume: number) => void;
  toggleMuted: () => void;
  setCrossfadeMs: (ms: number) => void;
  setDucking: (enabled: boolean) => void;
}

export function useAudioSettings(): AudioSettings {
  const [volume, setVolumeState] = useState(readVolume);
  const [muted, setMutedState] = useState(readMuted);
  const [crossfadeMs, setCrossfadeMsState] = useState(readCrossfadeMs);
  const [ducking, setDuckingState] = useState(readDucking);

  useEffect(() => {
    setMasterVolume(volume);
  }, [volume]);

  useEffect(() => {
    setMuted(muted);
  }, [muted]);

  useEffect(() => {
    setCrossfadeDuration(crossfadeMs);
  }, [crossfadeMs]);

  useEffect(() => {
    setDuckingEnabled(ducking);
  }, [ducking]);

  const setVolume = useCallback((next: number) => {
    const clamped = Math.min(1, Math.max(0, next));
    setVolumeState(clamped);
    try {
      globalThis.localStorage?.setItem(VOLUME_KEY, String(clamped));
    } catch {
    }
  }, []);

  const toggleMuted = useCallback(() => {
    setMutedState((current) => {
      const next = !current;
      try {
        globalThis.localStorage?.setItem(MUTED_KEY, String(next));
      } catch {
      }
      return next;
    });
  }, []);

  const setCrossfadeMs = useCallback((next: number) => {
    const clamped = Math.min(4000, Math.max(0, next));
    setCrossfadeMsState(clamped);
    try {
      globalThis.localStorage?.setItem(CROSSFADE_KEY, String(clamped));
    } catch {
    }
  }, []);

  const setDucking = useCallback((enabled: boolean) => {
    setDuckingState(enabled);
    try {
      globalThis.localStorage?.setItem(DUCKING_KEY, String(enabled));
    } catch {
    }
  }, []);

  return {
    volume,
    muted,
    crossfadeMs,
    duckingEnabled: ducking,
    setVolume,
    toggleMuted,
    setCrossfadeMs,
    setDucking,
  };
}

export function useAudioEngineState(): AudioEngineState {
  const [state, setState] = useState<AudioEngineState>({
    soundtrackId: null,
    soundtrackPlaying: false,
    soundtrackCurrentTime: 0,
    soundtrackDuration: 0,
    activeEffectIds: [],
    blocked: false,
    unavailableIds: [],
  });

  useEffect(() => subscribeAudioEngine(setState), []);

  return state;
}
