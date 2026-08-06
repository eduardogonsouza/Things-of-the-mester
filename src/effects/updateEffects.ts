import { Container } from "pixi.js";

export interface AnimatedEffectContainer extends Container {
  updateEffect?: (deltaSeconds: number) => void;
  cleanupEffect?: () => void;
}

export function attachEffectUpdater(
  container: Container,
  update: (deltaSeconds: number) => void,
  cleanup?: () => void,
): AnimatedEffectContainer {
  const animated = container as AnimatedEffectContainer;
  animated.updateEffect = update;
  animated.cleanupEffect = cleanup;
  return animated;
}

export function updateEffects(world: Container, deltaSeconds: number): void {
  const safeDelta = Math.min(0.05, Math.max(0, deltaSeconds));
  for (const child of world.children) {
    (child as AnimatedEffectContainer).updateEffect?.(safeDelta);
  }
}

export function destroyEffectContainer(container: Container): void {
  const animated = container as AnimatedEffectContainer;
  animated.cleanupEffect?.();
  animated.updateEffect = undefined;
  animated.cleanupEffect = undefined;
  if (!container.destroyed) {
    container.destroy({ children: true });
  }
}

export function particleDensityMultiplier(): number {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return 1;
  }

  const narrowScreen = window.matchMedia("(max-width: 800px)").matches;
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const limitedCpu =
    typeof navigator.hardwareConcurrency === "number" &&
    navigator.hardwareConcurrency <= 4;
  let lowPowerPreference = false;
  try {
    lowPowerPreference =
      globalThis.localStorage?.getItem("mester-performance-mode") === "low";
  } catch {
    lowPowerPreference = false;
  }

  const deviceMultiplier =
    narrowScreen || coarsePointer || limitedCpu ? 0.55 : 1;
  return deviceMultiplier * (lowPowerPreference ? 0.45 : 1);
}
