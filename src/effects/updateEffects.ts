import { Container } from "pixi.js";

export interface EffectBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface AnimatedEffectContainer extends Container {
  updateEffect?: (deltaSeconds: number) => void;
  cleanupEffect?: () => void;
  effectBounds?: EffectBounds | null;
  applyEffectDensity?: (density: number) => void;
}

export interface EffectUpdaterOptions {
  cleanup?: () => void;
  bounds?: EffectBounds | null;
  applyDensity?: (density: number) => void;
}

export function radialBounds(
  center: { x: number; y: number },
  radius: number,
): EffectBounds {
  return {
    left: center.x - radius,
    top: center.y - radius,
    right: center.x + radius,
    bottom: center.y + radius,
  };
}

export function worldBounds(width: number, height: number): EffectBounds {
  return { left: 0, top: 0, right: width, bottom: height };
}

export function attachEffectUpdater(
  container: Container,
  update: (deltaSeconds: number) => void,
  options: EffectUpdaterOptions = {},
): AnimatedEffectContainer {
  const animated = container as AnimatedEffectContainer;
  animated.updateEffect = update;
  animated.cleanupEffect = options.cleanup;
  animated.effectBounds = options.bounds ?? null;
  animated.applyEffectDensity = options.applyDensity;
  return animated;
}

function intersects(bounds: EffectBounds, visible: EffectBounds): boolean {
  return (
    bounds.left < visible.right &&
    bounds.right > visible.left &&
    bounds.top < visible.bottom &&
    bounds.bottom > visible.top
  );
}

export function updateEffects(
  world: Container,
  deltaSeconds: number,
  visible?: EffectBounds | null,
): void {
  const safeDelta = Math.min(0.05, Math.max(0, deltaSeconds));
  for (const child of world.children) {
    const animated = child as AnimatedEffectContainer;
    const bounds = animated.effectBounds;
    const culled = Boolean(visible && bounds && !intersects(bounds, visible));
    if (animated.visible === culled) {
      animated.visible = !culled;
    }
    if (culled) {
      continue;
    }
    animated.updateEffect?.(safeDelta);
  }
}

export function applyEffectsDensity(world: Container, density: number): void {
  for (const child of world.children) {
    (child as AnimatedEffectContainer).applyEffectDensity?.(density);
  }
}

export function destroyEffectContainer(container: Container): void {
  const animated = container as AnimatedEffectContainer;
  animated.cleanupEffect?.();
  animated.updateEffect = undefined;
  animated.cleanupEffect = undefined;
  animated.applyEffectDensity = undefined;
  animated.effectBounds = null;
  if (!container.destroyed) {
    container.destroy({ children: true });
  }
}
