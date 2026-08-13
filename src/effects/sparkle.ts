import { Container } from "pixi.js";

import type { SceneEffect } from "../model";
import { crossTexture, discTexture } from "./effectTextures";
import { applyDensity, createSpriteField, scaleToRadius } from "./spriteField";
import { particleDensityMultiplier } from "./qualityProfile";
import {
  attachEffectUpdater,
  radialBounds,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface Sparkle {
  x: number;
  y: number;
  age: number;
  lifetime: number;
  size: number;
}

export function createSparkleEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const count = Math.round(
    effect.intensity * 100 * particleDensityMultiplier(),
  );
  const radius = Math.max(20, effect.radius);

  const reset = (sparkle: Sparkle, initial = false) => {
    if (effect.position) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * radius;
      sparkle.x = effect.position.x + Math.cos(angle) * distance;
      sparkle.y = effect.position.y + Math.sin(angle) * distance;
    } else {
      sparkle.x = Math.random() * worldWidth;
      sparkle.y = Math.random() * worldHeight;
    }
    sparkle.lifetime = 0.7 + Math.random() * 2;
    sparkle.age = initial ? Math.random() * sparkle.lifetime : 0;
    sparkle.size = 1.5 + Math.random() * 4;
  };

  const sparkles: Sparkle[] = Array.from({ length: count }, () => {
    const sparkle: Sparkle = { x: 0, y: 0, age: 0, lifetime: 1, size: 2 };
    reset(sparkle, true);
    return sparkle;
  });

  container.label = `effect:${effect.id}:sparkle`;
  container.alpha = effect.opacity;
  container.blendMode = "add";

  const rays = createSpriteField(container, crossTexture(), count, effect.color);
  const cores = createSpriteField(container, discTexture(), count, effect.color);
  let activeCount = count;

  const draw = (deltaSeconds: number) => {
    for (let index = 0; index < activeCount; index += 1) {
      const sparkle = sparkles[index];
      sparkle.age += deltaSeconds;
      if (sparkle.age >= sparkle.lifetime) {
        reset(sparkle);
      }

      const progress = sparkle.age / sparkle.lifetime;
      const pulse = Math.sin(Math.PI * progress);
      const size = sparkle.size * (0.35 + pulse);
      const core = cores[index];
      core.position.set(sparkle.x, sparkle.y);
      core.scale.set(scaleToRadius(size));
      core.alpha = pulse;

      const ray = rays[index];
      const hasRays = size > 2.2;
      if (ray.visible !== hasRays) {
        ray.visible = hasRays;
      }
      if (hasRays) {
        ray.position.set(sparkle.x, sparkle.y);
        ray.scale.set(scaleToRadius(size * 1.8));
        ray.alpha = pulse * 0.65;
      }
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw, {
    bounds: effect.position
      ? radialBounds(effect.position, radius * 1.2)
      : worldBounds(worldWidth, worldHeight),
    applyDensity: (density) => {
      applyDensity(rays, density);
      activeCount = applyDensity(cores, density);
    },
  });
}
