import { Container } from "pixi.js";

import type { SceneEffect } from "../model";
import { ringTexture } from "./effectTextures";
import { applyDensity, createSpriteField, scaleToRadius } from "./spriteField";
import {
  attachEffectUpdater,
  radialBounds,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface RippleRing {
  x: number;
  y: number;
  age: number;
  lifetime: number;
}

export function createRippleEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const radius = Math.max(30, effect.radius);
  const count = Math.max(2, Math.round(3 + effect.intensity * 10));

  const reset = (ring: RippleRing, stagger = false) => {
    ring.x = effect.position
      ? effect.position.x + (Math.random() - 0.5) * radius * 0.2
      : Math.random() * worldWidth;
    ring.y = effect.position
      ? effect.position.y + (Math.random() - 0.5) * radius * 0.12
      : Math.random() * worldHeight;
    ring.lifetime = 1.6 + Math.random() * 1.4;
    ring.age = stagger ? Math.random() * ring.lifetime : 0;
  };
  const rings: RippleRing[] = Array.from({ length: count }, () => {
    const ring = { x: 0, y: 0, age: 0, lifetime: 1 };
    reset(ring, true);
    return ring;
  });

  container.label = `effect:${effect.id}:ripple`;
  container.alpha = effect.opacity;
  container.blendMode = "add";

  const sprites = createSpriteField(
    container,
    ringTexture(),
    count,
    effect.color,
  );
  let activeCount = count;

  const draw = (deltaSeconds: number) => {
    for (let index = 0; index < activeCount; index += 1) {
      const ring = rings[index];
      ring.age += deltaSeconds * (0.6 + effect.intensity * 0.8);
      if (ring.age >= ring.lifetime) reset(ring);
      const progress = ring.age / ring.lifetime;
      const sprite = sprites[index];
      sprite.position.set(ring.x, ring.y);
      sprite.scale.set(scaleToRadius(radius * (0.08 + progress * 0.92)));
      sprite.alpha = Math.pow(1 - progress, 1.5) * 0.75;
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw, {
    bounds: effect.position
      ? radialBounds(effect.position, radius * 1.3)
      : worldBounds(worldWidth, worldHeight),
    applyDensity: (density) => {
      activeCount = applyDensity(sprites, density);
    },
  });
}
