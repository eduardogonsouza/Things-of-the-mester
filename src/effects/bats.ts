import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import {
  attachEffectUpdater,
  particleDensityMultiplier,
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
  const graphics = new Graphics();
  const count = Math.round(
    effect.intensity * 45 * particleDensityMultiplier(),
  );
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
  container.addChild(graphics);

  const draw = (deltaSeconds: number) => {
    graphics.clear();
    for (const bat of bats) {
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
      const flap = Math.sin(bat.phase) * bat.size * 0.75;
      graphics.ellipse(bat.x, bat.y, bat.size * 0.35, bat.size * 0.7).fill({
        color: effect.color,
        alpha: 0.9,
      });
      graphics
        .poly([
          bat.x - bat.size * 0.15,
          bat.y,
          bat.x - bat.size * 1.8,
          bat.y - flap,
          bat.x - bat.size * 0.95,
          bat.y + bat.size * 0.55,
          bat.x,
          bat.y + bat.size * 0.2,
          bat.x + bat.size * 0.95,
          bat.y + bat.size * 0.55,
          bat.x + bat.size * 1.8,
          bat.y - flap,
          bat.x + bat.size * 0.15,
          bat.y,
        ])
        .fill({ color: effect.color, alpha: 0.82 });
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw);
}
