import type { SceneEffect, SceneEffectType } from "../model";

export const EFFECT_SPRITE_BUDGET: Record<SceneEffectType, number> = {
  dust: 640,
  rain: 300,
  embers: 300,
  fire: 240,
  bubbles: 230,
  snow: 220,
  sparkle: 200,
  fireflies: 130,
  leaves: 105,
  bats: 90,
  portal: 68,
  smoke: 48,
  ripple: 13,
  aurora: 10,
  lightning: 6,
  light: 1,
};

export type QualityTier = "full" | "balanced" | "economy";

export interface QualityProfile {
  tier: QualityTier;
  particleScale: number;
  targetFps: number;
  maxResolution: number;
  pixelBudget: number;
  blurStrength: number;
  blurQuality: number;
  antialias: boolean;
}

const PROFILES: Record<QualityTier, QualityProfile> = {
  full: {
    tier: "full",
    particleScale: 1,
    targetFps: 40,
    maxResolution: 2,
    pixelBudget: 8_000_000,
    blurStrength: 14,
    blurQuality: 2,
    antialias: true,
  },
  balanced: {
    tier: "balanced",
    particleScale: 0.7,
    targetFps: 30,
    maxResolution: 1.5,
    pixelBudget: 5_000_000,
    blurStrength: 10,
    blurQuality: 1,
    antialias: true,
  },
  economy: {
    tier: "economy",
    particleScale: 0.42,
    targetFps: 20,
    maxResolution: 1,
    pixelBudget: 2_500_000,
    blurStrength: 7,
    blurQuality: 1,
    antialias: false,
  },
};

const BALANCED_BUDGET = 420;
const ECONOMY_BUDGET = 1_000;

export function deviceIsLimited(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const matchesQuery =
    typeof window.matchMedia === "function" &&
    (window.matchMedia("(pointer: coarse)").matches ||
      window.matchMedia("(max-width: 800px)").matches);
  return matchesQuery || (navigator.hardwareConcurrency ?? 8) <= 4;
}

export function effectSpriteBudget(effects: SceneEffect[]): number {
  return effects.reduce(
    (total, effect) =>
      total + EFFECT_SPRITE_BUDGET[effect.type] * Math.max(0.1, effect.intensity),
    0,
  );
}

export function selectQualityProfile(
  effects: SceneEffect[],
  performanceMode: boolean,
): QualityProfile {
  if (performanceMode) {
    return PROFILES.economy;
  }
  const budget = effectSpriteBudget(effects);
  if (budget >= ECONOMY_BUDGET || (deviceIsLimited() && budget >= BALANCED_BUDGET)) {
    return PROFILES.economy;
  }
  if (budget >= BALANCED_BUDGET || deviceIsLimited()) {
    return PROFILES.balanced;
  }
  return PROFILES.full;
}

let activeProfile: QualityProfile = PROFILES.full;

export function withQualityProfile<T>(
  profile: QualityProfile,
  create: () => T,
): T {
  const previous = activeProfile;
  activeProfile = profile;
  try {
    return create();
  } finally {
    activeProfile = previous;
  }
}

export function particleDensityMultiplier(): number {
  return activeProfile.particleScale;
}

export function effectQualityMultiplier(): number {
  return activeProfile.particleScale;
}

export function activeBlurSettings(): { strength: number; quality: number } {
  return {
    strength: activeProfile.blurStrength,
    quality: activeProfile.blurQuality,
  };
}

const MIN_DENSITY = 0.35;
const DENSITY_STEP = 0.12;
const SMOOTHING = 0.85;

export interface DensityGovernor {
  density: () => number;
  sample: (measuredFps: number) => boolean;
}

export function createDensityGovernor(targetFps: number): DensityGovernor {
  let density = 1;
  let smoothedFps = targetFps;
  return {
    density: () => density,
    sample: (measuredFps: number) => {
      if (!Number.isFinite(measuredFps) || measuredFps <= 0) {
        return false;
      }
      smoothedFps = smoothedFps * SMOOTHING + measuredFps * (1 - SMOOTHING);
      const previous = density;
      if (smoothedFps < targetFps * 0.75) {
        density = Math.max(MIN_DENSITY, density - DENSITY_STEP);
      } else if (smoothedFps > targetFps * 0.95) {
        density = Math.min(1, density + DENSITY_STEP / 2);
      }
      return density !== previous;
    },
  };
}
