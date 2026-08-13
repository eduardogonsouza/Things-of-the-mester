import { Container } from "pixi.js";

import type { SceneEffect } from "../model";
import { STREAK_CORE_WIDTH, TEXTURE_SIZE, streakTexture } from "./effectTextures";
import { applyDensity, createSpriteField } from "./spriteField";
import { particleDensityMultiplier } from "./qualityProfile";
import {
  attachEffectUpdater,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface RainDrop {
  x: number;
  y: number;
  length: number;
  speed: number;
  drift: number;
}

export function createRainEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const count = Math.round(
    effect.intensity * 300 * particleDensityMultiplier(),
  );
  const drops: RainDrop[] = Array.from({ length: count }, () => ({
    x: Math.random() * (worldWidth + 160) - 80,
    y: Math.random() * worldHeight,
    length: 14 + Math.random() * 24,
    speed: 430 + Math.random() * 380 + effect.intensity * 260,
    drift: 70 + Math.random() * 45,
  }));

  container.label = `effect:${effect.id}:rain`;
  container.alpha = effect.opacity;

  const sprites = createSpriteField(
    container,
    streakTexture(),
    count,
    effect.color,
  );
  const width = 1 + effect.intensity * 1.2;
  const slantRatio = 0.27;
  const rotation = Math.atan(slantRatio);
  drops.forEach((drop, index) => {
    const sprite = sprites[index];
    sprite.rotation = -rotation;
    sprite.scale.set(
      width / STREAK_CORE_WIDTH,
      (drop.length * Math.hypot(1, slantRatio)) / TEXTURE_SIZE,
    );
    sprite.alpha = 0.42 + Math.random() * 0.28;
  });
  let activeCount = count;

  const draw = (deltaSeconds: number) => {
    for (let index = 0; index < activeCount; index += 1) {
      const drop = drops[index];
      drop.x += drop.drift * deltaSeconds;
      drop.y += drop.speed * deltaSeconds;
      if (drop.y - drop.length > worldHeight || drop.x > worldWidth + 100) {
        drop.x = Math.random() * (worldWidth + 100) - 100;
        drop.y = -drop.length - Math.random() * 120;
      }
      sprites[index].position.set(
        drop.x + (drop.length * slantRatio) / 2,
        drop.y + drop.length / 2,
      );
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw, {
    bounds: worldBounds(worldWidth, worldHeight),
    applyDensity: (density) => {
      activeCount = applyDensity(sprites, density);
    },
  });
}
