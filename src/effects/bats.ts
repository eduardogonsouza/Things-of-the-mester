import { Container } from "pixi.js";

import type { SceneEffect } from "../model";
import { BAT_UNIT, batTexture } from "./effectTextures";
import { applyDensity, createSpriteField } from "./spriteField";
import { particleDensityMultiplier } from "./qualityProfile";
import {
  attachEffectUpdater,
  radialBounds,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface Bat {
  x: number;
  y: number;
  speed: number;
  phase: number;
  size: number;
  vertical: number;
}

export function createBatsEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const count = Math.round(effect.intensity * 45 * particleDensityMultiplier());
  const radius = Math.max(80, effect.radius);
  const center = effect.position ?? { x: worldWidth / 2, y: worldHeight / 2 };

  const createBat = (): Bat => ({
    x: effect.position
      ? center.x + (Math.random() - 0.5) * radius * 1.5
      : Math.random() * worldWidth,
    y: effect.position
      ? center.y + (Math.random() - 0.5) * radius
      : worldHeight * (0.08 + Math.random() * 0.58),
    speed: 45 + Math.random() * 90 + effect.intensity * 55,
    phase: Math.random() * Math.PI * 2,
    size: 4 + Math.random() * 7,
    vertical: (Math.random() - 0.5) * 18,
  });
  const bats = Array.from({ length: count }, createBat);

  container.label = `effect:${effect.id}:bats`;
  container.alpha = effect.opacity;

  const sprites = createSpriteField(
    container,
    batTexture(),
    count,
    effect.color,
  );
  sprites.forEach((sprite) => {
    sprite.alpha = 0.86;
  });
  let activeCount = count;

  const draw = (deltaSeconds: number) => {
    for (let index = 0; index < activeCount; index += 1) {
      const bat = bats[index];
      bat.phase += deltaSeconds * (7 + effect.intensity * 5);
      bat.x += bat.speed * deltaSeconds;
      bat.y += (bat.vertical + Math.sin(bat.phase * 0.37) * 12) * deltaSeconds;
      const rightLimit = effect.position ? center.x + radius : worldWidth + 30;
      if (bat.x > rightLimit) {
        bat.x = effect.position ? center.x - radius : -30;
        bat.y = effect.position
          ? center.y + (Math.random() - 0.5) * radius
          : worldHeight * (0.08 + Math.random() * 0.58);
      }
      const scale = bat.size / BAT_UNIT;
      const sprite = sprites[index];
      sprite.position.set(bat.x, bat.y);
      sprite.scale.set(scale, scale * (1 + Math.sin(bat.phase) * 0.38));
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw, {
    bounds: effect.position
      ? radialBounds(center, radius * 1.6)
      : worldBounds(worldWidth, worldHeight),
    applyDensity: (density) => {
      activeCount = applyDensity(sprites, density);
    },
  });
}
