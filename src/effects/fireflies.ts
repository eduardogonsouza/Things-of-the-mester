import { Container } from "pixi.js";

import type { SceneEffect } from "../model";
import { discTexture, glowTexture } from "./effectTextures";
import { applyDensity, createSpriteField, scaleToRadius } from "./spriteField";
import { particleDensityMultiplier } from "./qualityProfile";
import {
  attachEffectUpdater,
  radialBounds,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  turn: number;
  size: number;
}

export function createFirefliesEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const count = Math.round(
    effect.intensity * 65 * particleDensityMultiplier(),
  );
  const radius = Math.max(40, effect.radius);
  const center = effect.position ?? { x: worldWidth / 2, y: worldHeight / 2 };

  const createFirefly = (): Firefly => {
    const angle = Math.random() * Math.PI * 2;
    const distance = effect.position
      ? Math.sqrt(Math.random()) * radius
      : Math.random() * Math.hypot(worldWidth, worldHeight) * 0.45;
    return {
      x: effect.position
        ? center.x + Math.cos(angle) * distance
        : Math.random() * worldWidth,
      y: effect.position
        ? center.y + Math.sin(angle) * distance
        : Math.random() * worldHeight,
      vx: (Math.random() - 0.5) * 20,
      vy: (Math.random() - 0.5) * 20,
      phase: Math.random() * Math.PI * 2,
      turn: Math.random() * Math.PI * 2,
      size: 1.2 + Math.random() * 2.2,
    };
  };
  const fireflies = Array.from({ length: count }, createFirefly);

  container.label = `effect:${effect.id}:fireflies`;
  container.alpha = effect.opacity;
  container.blendMode = "add";

  const halos = createSpriteField(
    container,
    glowTexture(),
    count,
    effect.color,
  );
  const cores = createSpriteField(container, discTexture(), count, effect.color);
  fireflies.forEach((firefly, index) => {
    halos[index].scale.set(scaleToRadius(firefly.size * 3.2));
    cores[index].scale.set(scaleToRadius(firefly.size));
  });
  let activeCount = count;

  const draw = (deltaSeconds: number) => {
    for (let index = 0; index < activeCount; index += 1) {
      const firefly = fireflies[index];
      firefly.phase += deltaSeconds * (1.5 + effect.intensity * 2.5);
      firefly.turn += deltaSeconds * (0.45 + Math.random() * 0.15);
      firefly.vx += Math.cos(firefly.turn) * 8 * deltaSeconds;
      firefly.vy += Math.sin(firefly.turn * 1.17) * 8 * deltaSeconds;
      firefly.vx *= 0.995;
      firefly.vy *= 0.995;
      firefly.x += firefly.vx * deltaSeconds;
      firefly.y += firefly.vy * deltaSeconds;

      if (effect.position) {
        const dx = firefly.x - center.x;
        const dy = firefly.y - center.y;
        const distance = Math.hypot(dx, dy);
        if (distance > radius) {
          firefly.vx -= (dx / distance) * 24 * deltaSeconds;
          firefly.vy -= (dy / distance) * 24 * deltaSeconds;
        }
      } else {
        firefly.x = (firefly.x + worldWidth) % worldWidth;
        firefly.y = (firefly.y + worldHeight) % worldHeight;
      }

      const pulse = 0.18 + Math.pow((Math.sin(firefly.phase) + 1) / 2, 3) * 0.82;
      const halo = halos[index];
      const core = cores[index];
      halo.position.set(firefly.x, firefly.y);
      halo.alpha = pulse * 0.12;
      core.position.set(firefly.x, firefly.y);
      core.alpha = pulse;
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw, {
    bounds: effect.position
      ? radialBounds(center, radius * 1.2)
      : worldBounds(worldWidth, worldHeight),
    applyDensity: (density) => {
      applyDensity(halos, density);
      activeCount = applyDensity(cores, density);
    },
  });
}
