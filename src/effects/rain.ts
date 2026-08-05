import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import {
  attachEffectUpdater,
  particleDensityMultiplier,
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
  const graphics = new Graphics();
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
  container.addChild(graphics);

  const draw = (deltaSeconds: number) => {
    graphics.clear();
    for (const drop of drops) {
      drop.x += drop.drift * deltaSeconds;
      drop.y += drop.speed * deltaSeconds;
      if (drop.y - drop.length > worldHeight || drop.x > worldWidth + 100) {
        drop.x = Math.random() * (worldWidth + 100) - 100;
        drop.y = -drop.length - Math.random() * 120;
      }

      const slant = drop.length * 0.27;
      graphics
        .moveTo(drop.x, drop.y)
        .lineTo(drop.x + slant, drop.y + drop.length)
        .stroke({
          color: effect.color,
          width: 1 + effect.intensity * 1.2,
          alpha: 0.42 + Math.random() * 0.28,
        });
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw);
}
