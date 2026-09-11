import type { AudioLibraryItem } from "@/helpers/model";
import { resolveAudioObjectUrl } from "@/stores/audioStore";

export interface AudioEngineState {
  soundtrackId: string | null;
  soundtrackPlaying: boolean;
  soundtrackCurrentTime: number;
  soundtrackDuration: number;
  activeEffectIds: string[];
  blocked: boolean;
  unavailableIds: string[];
}

const DEFAULT_CROSSFADE_MS = 700;
const FADE_STEP_MS = 40;
const MAX_CONCURRENT_EFFECTS = 8;
const DUCK_MULTIPLIER = 0.35;
const DUCK_FADE_MS = 220;

type Listener = (state: AudioEngineState) => void;

let masterVolume = 0.7;
let muted = false;
let crossfadeMs = DEFAULT_CROSSFADE_MS;
let duckingEnabled = true;

let soundtrackItem: AudioLibraryItem | null = null;
let soundtrackSceneVolume = 1;
let soundtrackElement: HTMLAudioElement | null = null;
let soundtrackToken = 0;
let soundtrackEndedListener: (() => void) | null = null;

const effectElements = new Map<string, HTMLAudioElement[]>();
const unavailableIds = new Set<string>();
const listeners = new Set<Listener>();
const fadeTimers = new WeakMap<HTMLAudioElement, number>();

let blocked = false;

function currentState(): AudioEngineState {
  return {
    soundtrackId: soundtrackItem?.id ?? null,
    soundtrackPlaying:
      soundtrackElement !== null && !soundtrackElement.paused,
    soundtrackCurrentTime: soundtrackElement?.currentTime ?? 0,
    soundtrackDuration:
      soundtrackElement && Number.isFinite(soundtrackElement.duration)
        ? soundtrackElement.duration
        : 0,
    activeEffectIds: [...effectElements.keys()],
    blocked,
    unavailableIds: [...unavailableIds],
  };
}

function emit(): void {
  const state = currentState();
  for (const listener of listeners) {
    listener(state);
  }
}

export function subscribeAudioEngine(listener: Listener): () => void {
  listeners.add(listener);
  listener(currentState());
  return () => listeners.delete(listener);
}

function cancelFade(element: HTMLAudioElement): void {
  const timer = fadeTimers.get(element);
  if (timer !== undefined) {
    window.clearInterval(timer);
    fadeTimers.delete(element);
  }
}

function fadeTo(
  element: HTMLAudioElement,
  target: number,
  durationMs: number,
  onDone?: () => void,
): void {
  cancelFade(element);

  const clampedTarget = Math.min(1, Math.max(0, target));
  const start = element.volume;
  const steps = Math.max(1, Math.round(durationMs / FADE_STEP_MS));
  let step = 0;

  const timer = window.setInterval(() => {
    step += 1;
    const ratio = step / steps;
    element.volume = Math.min(
      1,
      Math.max(0, start + (clampedTarget - start) * ratio),
    );

    if (step >= steps) {
      cancelFade(element);
      element.volume = clampedTarget;
      onDone?.();
    }
  }, FADE_STEP_MS);

  fadeTimers.set(element, timer);
}

function duckMultiplier(): number {
  return duckingEnabled && effectElements.size > 0 ? DUCK_MULTIPLIER : 1;
}

function soundtrackTargetVolume(): number {
  if (muted || soundtrackItem === null) {
    return 0;
  }
  return (
    masterVolume * soundtrackSceneVolume * soundtrackItem.volume * duckMultiplier()
  );
}

function updateDucking(): void {
  if (soundtrackElement === null || soundtrackItem === null) {
    return;
  }
  fadeTo(soundtrackElement, soundtrackTargetVolume(), DUCK_FADE_MS);
}

export function setDuckingEnabled(enabled: boolean): void {
  duckingEnabled = enabled;
  updateDucking();
}

export function setCrossfadeDuration(ms: number): void {
  crossfadeMs = Math.min(4000, Math.max(0, ms));
}

function effectTargetVolume(item: AudioLibraryItem): number {
  return muted ? 0 : masterVolume * item.volume;
}

async function resolveSource(item: AudioLibraryItem): Promise<string | null> {
  if (item.url !== null) {
    return item.url;
  }
  if (item.blobId === null) {
    return null;
  }
  return resolveAudioObjectUrl(item.blobId);
}

function markUnavailable(itemId: string, unavailable: boolean): void {
  if (unavailable === unavailableIds.has(itemId)) {
    return;
  }

  if (unavailable) {
    unavailableIds.add(itemId);
  } else {
    unavailableIds.delete(itemId);
  }
  emit();
}

function disposeSoundtrack(element: HTMLAudioElement): void {
  cancelFade(element);
  element.pause();
  element.removeAttribute("src");
  element.load();
}

export function setMasterVolume(volume: number): void {
  masterVolume = Math.min(1, Math.max(0, volume));
  applyVolumes();
}

export function setMuted(nextMuted: boolean): void {
  muted = nextMuted;
  applyVolumes();
}

function applyVolumes(): void {
  if (soundtrackElement !== null) {
    cancelFade(soundtrackElement);
    soundtrackElement.volume = soundtrackTargetVolume();
  }

  for (const elements of effectElements.values()) {
    for (const element of elements) {
      const base = Number(element.dataset.baseVolume ?? "1");
      element.volume = muted
        ? 0
        : Math.min(
            1,
            Math.max(0, masterVolume * (Number.isFinite(base) ? base : 1)),
          );
    }
  }
}

export async function setSoundtrack(
  item: AudioLibraryItem | null,
  sceneVolume: number,
  options: { forceNoLoop?: boolean } = {},
): Promise<void> {
  soundtrackSceneVolume = Math.min(1, Math.max(0, sceneVolume));
  const loop = options.forceNoLoop === true ? false : (item?.loop ?? false);

  const sameSource =
    item !== null &&
    soundtrackItem !== null &&
    item.id === soundtrackItem.id &&
    item.url === soundtrackItem.url &&
    item.blobId === soundtrackItem.blobId;

  if (sameSource && item !== null) {
    soundtrackItem = item;
    if (soundtrackElement !== null) {
      soundtrackElement.loop = loop;
      cancelFade(soundtrackElement);
      soundtrackElement.volume = soundtrackTargetVolume();
    }
    emit();
    return;
  }

  const token = (soundtrackToken += 1);
  const previous = soundtrackElement;

  if (previous !== null) {
    fadeTo(previous, 0, crossfadeMs, () => disposeSoundtrack(previous));
  }

  soundtrackElement = null;
  soundtrackItem = item;

  if (item === null) {
    emit();
    return;
  }

  const source = await resolveSource(item);
  if (token !== soundtrackToken) {
    return;
  }

  if (source === null) {
    markUnavailable(item.id, true);
    emit();
    return;
  }

  const element = new Audio(source);
  element.loop = loop;
  element.preload = "auto";
  element.volume = 0;
  element.addEventListener("error", () => {
    if (token === soundtrackToken) {
      markUnavailable(item.id, true);
    }
  });
  element.addEventListener("timeupdate", () => {
    if (token === soundtrackToken) emit();
  });
  element.addEventListener("loadedmetadata", () => {
    if (token === soundtrackToken) emit();
  });
  element.addEventListener("seeked", () => {
    if (token === soundtrackToken) emit();
  });
  element.addEventListener("ended", () => {
    if (token === soundtrackToken) soundtrackEndedListener?.();
  });

  soundtrackElement = element;

  try {
    await element.play();
    if (token !== soundtrackToken) {
      disposeSoundtrack(element);
      return;
    }
    blocked = false;
    markUnavailable(item.id, false);
    fadeTo(element, soundtrackTargetVolume(), crossfadeMs);
  } catch {
    if (token !== soundtrackToken) {
      return;
    }
    blocked = true;
  }

  emit();
}

export function setSoundtrackEndedListener(
  listener: (() => void) | null,
): void {
  soundtrackEndedListener = listener;
}

export function pauseSoundtrack(): void {
  const element = soundtrackElement;
  if (element === null) {
    return;
  }
  cancelFade(element);
  element.pause();
  emit();
}

export async function resumeSoundtrack(): Promise<void> {
  return resumeBlockedAudio();
}

export function seekSoundtrack(time: number): void {
  const element = soundtrackElement;
  if (element === null) {
    return;
  }

  const duration = element.duration;
  element.currentTime = Number.isFinite(duration)
    ? Math.min(Math.max(time, 0), duration)
    : Math.max(time, 0);
  emit();
}

export function stopSoundtrack(): void {
  soundtrackToken += 1;
  const element = soundtrackElement;
  soundtrackElement = null;
  soundtrackItem = null;

  if (element !== null) {
    fadeTo(element, 0, crossfadeMs, () => disposeSoundtrack(element));
  }

  emit();
}

export async function resumeBlockedAudio(): Promise<void> {
  const element = soundtrackElement;
  if (element === null) {
    blocked = false;
    emit();
    return;
  }

  try {
    await element.play();
    blocked = false;
    fadeTo(element, soundtrackTargetVolume(), crossfadeMs);
  } catch {
    blocked = true;
  }

  emit();
}

export async function playEffect(item: AudioLibraryItem): Promise<void> {
  const source = await resolveSource(item);
  if (source === null) {
    markUnavailable(item.id, true);
    return;
  }

  const running = effectElements.get(item.id) ?? [];
  const total = [...effectElements.values()].reduce(
    (count, list) => count + list.length,
    0,
  );
  if (total >= MAX_CONCURRENT_EFFECTS) {
    return;
  }

  const element = new Audio(source);
  element.loop = item.loop;
  element.preload = "auto";
  element.dataset.baseVolume = String(item.volume);
  element.volume = effectTargetVolume(item);

  const cleanup = () => {
    const list = effectElements.get(item.id);
    if (list === undefined) {
      return;
    }
    const next = list.filter((candidate) => candidate !== element);
    if (next.length === 0) {
      effectElements.delete(item.id);
    } else {
      effectElements.set(item.id, next);
    }
    updateDucking();
    emit();
  };

  element.addEventListener("ended", cleanup);
  element.addEventListener("error", () => {
    markUnavailable(item.id, true);
    cleanup();
  });

  effectElements.set(item.id, [...running, element]);
  updateDucking();

  try {
    await element.play();
    blocked = false;
    markUnavailable(item.id, false);
  } catch {
    blocked = true;
    cleanup();
    return;
  }

  emit();
}

export function stopEffect(itemId: string): void {
  const elements = effectElements.get(itemId);
  if (elements === undefined) {
    return;
  }

  effectElements.delete(itemId);
  for (const element of elements) {
    cancelFade(element);
    element.pause();
    element.removeAttribute("src");
    element.load();
  }

  updateDucking();
  emit();
}

export function stopAllEffects(): void {
  for (const itemId of [...effectElements.keys()]) {
    stopEffect(itemId);
  }
}

export function shutdownAudioEngine(): void {
  stopAllEffects();
  stopSoundtrack();
}
