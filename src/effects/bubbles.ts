import { Container } from "pixi.js";

import type { SceneEffect } from "../model";
import { discTexture, ringTexture } from "./effectTextures";
import { applyDensity, createSpriteField, scaleToRadius } from "./spriteField";
import { particleDensityMultiplier } from "./qualityProfile";
import {
  attachEffectUpdater,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface Bubble {
  x: number;
  y: number;
  radius: number;
  speed: number;
  phase: number;
  sway: number;
}

export function createBubblesEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const count = Math.round(
    effect.intensity * 115 * particleDensityMultiplier(),
  );
  const bubbles: Bubble[] = Array.from({ length: count }, () => ({
    x: Math.random() * worldWidth,
    y: Math.random() * worldHeight,
    radius: 2 + Math.random() * 9,
    speed: 28 + Math.random() * 80,
    phase: Math.random() * Math.PI * 2,
    sway: 7 + Math.random() * 22,
  }));

  container.label = `effect:${effect.id}:bubbles`;
  container.alpha = effect.opacity;

  const shells = createSpriteField(
    container,
    ringTexture(),
    count,
    effect.color,
  );
  const highlights = createSpriteField(
    container,
    discTexture(),
    count,
    "#ffffff",
  );
  bubbles.forEach((bubble, index) => {
    const shell = shells[index];
    shell.scale.set(scaleToRadius(bubble.radius));
    shell.alpha = 0.52;
    const highlight = highlights[index];
    highlight.scale.set(scaleToRadius(Math.max(0.6, bubble.radius * 0.16)));
    highlight.alpha = 0.6;
  });
  let activeCount = count;

  const draw = (deltaSeconds: number) => {
    for (let index = 0; index < activeCount; index += 1) {
      const bubble = bubbles[index];
      bubble.phase += deltaSeconds * 1.5;
      bubble.y -= (bubble.speed + effect.intensity * 35) * deltaSeconds;
      bubble.x += Math.sin(bubble.phase) * bubble.sway * deltaSeconds;
      if (bubble.y + bubble.radius < 0) {
        bubble.y = worldHeight + bubble.radius + Math.random() * 60;
        bubble.x = Math.random() * worldWidth;
      }
      shells[index].position.set(bubble.x, bubble.y);
      highlights[index].position.set(
        bubble.x - bubble.radius * 0.32,
        bubble.y - bubble.radius * 0.32,
      );
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw, {
    bounds: worldBounds(worldWidth, worldHeight),
    applyDensity: (density) => {
      applyDensity(highlights, density);
      activeCount = applyDensity(shells, density);
    },
  });
}
