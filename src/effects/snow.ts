import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import { discTexture } from "./effectTextures";
import { applyDensity, createSpriteField, scaleToRadius } from "./spriteField";
import { particleDensityMultiplier } from "./qualityProfile";
import {
  attachEffectUpdater,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface Snowflake {
  baseX: number;
  y: number;
  radius: number;
  speed: number;
  phase: number;
  phaseSpeed: number;
  sway: number;
}

export function createSnowEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const count = Math.round(
    effect.intensity * 220 * particleDensityMultiplier(),
  );
  const flakes: Snowflake[] = Array.from({ length: count }, () => ({
    baseX: Math.random() * worldWidth,
    y: Math.random() * worldHeight,
    radius: 2 + Math.random() * 3,
    speed: 28 + Math.random() * 55 + effect.intensity * 35,
    phase: Math.random() * Math.PI * 2,
    phaseSpeed: 0.7 + Math.random() * 1.3,
    sway: 10 + Math.random() * 28,
  }));

  container.label = `effect:${effect.id}:snow`;
  container.alpha = effect.opacity;

  if (effect.intensity > 0.55) {
    const ground = new Graphics();
    ground.rect(0, worldHeight - 3, worldWidth, 3).fill({
      color: effect.color,
      alpha: Math.min(0.2, effect.intensity * 0.18),
    });
    container.addChild(ground);
  }

  const sprites = createSpriteField(
    container,
    discTexture(),
    count,
    effect.color,
  );
  flakes.forEach((flake, index) => {
    const sprite = sprites[index];
    sprite.scale.set(scaleToRadius(flake.radius));
    sprite.alpha = 0.5 + flake.radius / 10;
  });
  let activeCount = count;

  const draw = (deltaSeconds: number) => {
    for (let index = 0; index < activeCount; index += 1) {
      const flake = flakes[index];
      flake.y += flake.speed * deltaSeconds;
      flake.phase += flake.phaseSpeed * deltaSeconds;
      if (flake.y - flake.radius > worldHeight) {
        flake.y = -flake.radius - Math.random() * 80;
        flake.baseX = Math.random() * worldWidth;
      }
      sprites[index].position.set(
        flake.baseX + Math.sin(flake.phase) * flake.sway,
        flake.y,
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
