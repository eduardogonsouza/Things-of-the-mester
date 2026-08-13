import { Container } from "pixi.js";

import type { SceneEffect } from "../model";
import { discTexture, glowTexture } from "./effectTextures";
import { applyDensity, createSpriteField, scaleToRadius } from "./spriteField";
import { particleDensityMultiplier } from "./qualityProfile";
import {
  attachEffectUpdater,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  alpha: number;
}

export function createDustEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const count = Math.round(
    effect.intensity * 320 * particleDensityMultiplier(),
  );
  const motes: DustMote[] = Array.from({ length: count }, () => ({
    x: Math.random() * worldWidth,
    y: Math.random() * worldHeight,
    vx: 5 + Math.random() * 16,
    vy: -3 + Math.random() * 8,
    size: 1.2 + Math.random() * 2.8,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.55 + Math.random() * 0.4,
  }));

  container.label = `effect:${effect.id}:dust`;
  container.alpha = Math.min(1, effect.opacity * 1.35);
  container.blendMode = "screen";

  const halos = createSpriteField(
    container,
    glowTexture(),
    count,
    effect.color,
  );
  const cores = createSpriteField(container, discTexture(), count, effect.color);
  motes.forEach((mote, index) => {
    halos[index].scale.set(scaleToRadius(mote.size * 2.5));
    cores[index].scale.set(scaleToRadius(mote.size));
  });
  let activeCount = count;

  const draw = (deltaSeconds: number) => {
    for (let index = 0; index < activeCount; index += 1) {
      const mote = motes[index];
      mote.phase += deltaSeconds * 0.8;
      mote.x += (mote.vx + Math.sin(mote.phase) * 3) * deltaSeconds;
      mote.y += (mote.vy + Math.cos(mote.phase * 0.7) * 2) * deltaSeconds;
      if (mote.x > worldWidth + 4) mote.x = -4;
      if (mote.y < -4) mote.y = worldHeight + 4;
      if (mote.y > worldHeight + 4) mote.y = -4;
      const twinkle = 0.78 + Math.sin(mote.phase) * 0.18;
      const halo = halos[index];
      const core = cores[index];
      halo.position.set(mote.x, mote.y);
      halo.alpha = mote.alpha * twinkle * 0.14;
      core.position.set(mote.x, mote.y);
      core.alpha = mote.alpha * twinkle;
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw, {
    bounds: worldBounds(worldWidth, worldHeight),
    applyDensity: (density) => {
      applyDensity(halos, density);
      activeCount = applyDensity(cores, density);
    },
  });
}
