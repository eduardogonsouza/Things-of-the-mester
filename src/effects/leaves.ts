import { Container } from "pixi.js";

import type { SceneEffect } from "../model";
import { leafTexture } from "./effectTextures";
import { applyDensity, createSpriteField, scaleToRadius } from "./spriteField";
import { particleDensityMultiplier } from "./qualityProfile";
import {
  attachEffectUpdater,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface FallingLeaf {
  x: number;
  y: number;
  speed: number;
  phase: number;
  spin: number;
  size: number;
  sway: number;
}

export function createLeavesEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const count = Math.round(
    effect.intensity * 105 * particleDensityMultiplier(),
  );
  const leaves: FallingLeaf[] = Array.from({ length: count }, () => ({
    x: Math.random() * worldWidth,
    y: Math.random() * worldHeight,
    speed: 35 + Math.random() * 75,
    phase: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 4,
    size: 4 + Math.random() * 7,
    sway: 18 + Math.random() * 45,
  }));

  container.label = `effect:${effect.id}:leaves`;
  container.alpha = effect.opacity;

  const sprites = createSpriteField(
    container,
    leafTexture(),
    count,
    effect.color,
  );
  leaves.forEach((leaf, index) => {
    sprites[index].scale.set(scaleToRadius(leaf.size));
  });
  let activeCount = count;

  const draw = (deltaSeconds: number) => {
    for (let index = 0; index < activeCount; index += 1) {
      const leaf = leaves[index];
      leaf.phase += deltaSeconds * (0.9 + Math.abs(leaf.spin));
      leaf.y += (leaf.speed + effect.intensity * 35) * deltaSeconds;
      leaf.x += Math.sin(leaf.phase) * leaf.sway * deltaSeconds;
      if (leaf.y - leaf.size > worldHeight) {
        leaf.y = -leaf.size - Math.random() * 80;
        leaf.x = Math.random() * worldWidth;
      }
      const sprite = sprites[index];
      sprite.position.set(leaf.x, leaf.y);
      sprite.rotation = leaf.phase * leaf.spin - Math.PI / 2;
      sprite.alpha = 0.62 + Math.sin(leaf.phase) * 0.22;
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
