import { BlurFilter, Container } from "pixi.js";

import type { SceneEffect } from "../model";
import { glowTexture } from "./effectTextures";
import { applyDensity, createSpriteField, scaleToRadius } from "./spriteField";
import {
  activeBlurSettings,
  particleDensityMultiplier,
} from "./qualityProfile";
import {
  attachEffectUpdater,
  radialBounds,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  lifetime: number;
  size: number;
  phase: number;
}

export function createSmokeEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const blurSettings = activeBlurSettings();
  const blur = new BlurFilter({
    strength: blurSettings.strength,
    quality: blurSettings.quality,
  });
  const count = Math.round(effect.intensity * 48 * particleDensityMultiplier());
  const radius = Math.max(30, effect.radius);

  const reset = (puff: SmokePuff, initial = false) => {
    const localized = effect.position !== null;
    const centerX = localized ? effect.position!.x : Math.random() * worldWidth;
    const centerY = localized
      ? effect.position!.y
      : Math.random() * worldHeight;
    puff.x = centerX + (Math.random() - 0.5) * radius;
    puff.y = centerY + (Math.random() - 0.5) * radius * 0.55;
    puff.vx = (Math.random() - 0.5) * 16;
    puff.vy = -(5 + Math.random() * 14 + effect.intensity * 10);
    puff.lifetime = 5 + Math.random() * 6;
    puff.age = initial ? Math.random() * puff.lifetime : 0;
    puff.size = radius * (0.18 + Math.random() * 0.3);
    puff.phase = Math.random() * Math.PI * 2;
  };

  const puffs: SmokePuff[] = Array.from({ length: count }, () => {
    const puff: SmokePuff = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      lifetime: 1,
      size: 20,
      phase: 0,
    };
    reset(puff, true);
    return puff;
  });

  container.label = `effect:${effect.id}:smoke`;
  container.alpha = effect.opacity;
  container.filters = [blur];

  const sprites = createSpriteField(
    container,
    glowTexture(),
    count,
    effect.color,
  );
  let activeCount = count;

  const draw = (deltaSeconds: number) => {
    for (let index = 0; index < activeCount; index += 1) {
      const puff = puffs[index];
      puff.age += deltaSeconds;
      if (puff.age >= puff.lifetime) {
        reset(puff);
      }

      const progress = puff.age / puff.lifetime;
      puff.phase += deltaSeconds * 0.7;
      puff.x += (puff.vx + Math.sin(puff.phase) * 5) * deltaSeconds;
      puff.y += puff.vy * deltaSeconds;
      const envelope = Math.sin(Math.PI * progress);
      const sprite = sprites[index];
      sprite.position.set(puff.x, puff.y);
      sprite.scale.set(scaleToRadius(puff.size * (0.7 + progress * 0.75)));
      sprite.alpha = envelope * 0.34;
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw, {
    cleanup: () => blur.destroy(),
    bounds: effect.position
      ? radialBounds(effect.position, radius * 2 + 240)
      : worldBounds(worldWidth, worldHeight),
    applyDensity: (density) => {
      activeCount = applyDensity(sprites, density);
    },
  });
}
