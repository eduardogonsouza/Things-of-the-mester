import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import {
  attachEffectUpdater,
  particleDensityMultiplier,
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
  const graphics = new Graphics();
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
  container.addChild(graphics);

  const draw = (deltaSeconds: number) => {
    graphics.clear();
    for (const flake of flakes) {
      flake.y += flake.speed * deltaSeconds;
      flake.phase += flake.phaseSpeed * deltaSeconds;
      if (flake.y - flake.radius > worldHeight) {
        flake.y = -flake.radius - Math.random() * 80;
        flake.baseX = Math.random() * worldWidth;
      }

      const x = flake.baseX + Math.sin(flake.phase) * flake.sway;
      graphics.circle(x, flake.y, flake.radius).fill({
        color: effect.color,
        alpha: 0.5 + flake.radius / 10,
      });
    }

    if (effect.intensity > 0.55) {
      graphics.rect(0, worldHeight - 3, worldWidth, 3).fill({
        color: effect.color,
        alpha: Math.min(0.2, effect.intensity * 0.18),
      });
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw);
}
