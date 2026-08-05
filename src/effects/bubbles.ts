import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import {
  attachEffectUpdater,
  particleDensityMultiplier,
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
  const graphics = new Graphics();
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
  container.addChild(graphics);

  const draw = (deltaSeconds: number) => {
    graphics.clear();
    for (const bubble of bubbles) {
      bubble.phase += deltaSeconds * 1.5;
      bubble.y -= (bubble.speed + effect.intensity * 35) * deltaSeconds;
      bubble.x += Math.sin(bubble.phase) * bubble.sway * deltaSeconds;
      if (bubble.y + bubble.radius < 0) {
        bubble.y = worldHeight + bubble.radius + Math.random() * 60;
        bubble.x = Math.random() * worldWidth;
      }
      graphics.circle(bubble.x, bubble.y, bubble.radius).stroke({
        color: effect.color,
        width: Math.max(0.8, bubble.radius * 0.14),
        alpha: 0.52,
      });
      graphics
        .circle(
          bubble.x - bubble.radius * 0.32,
          bubble.y - bubble.radius * 0.32,
          Math.max(0.6, bubble.radius * 0.16),
        )
        .fill({ color: "#ffffff", alpha: 0.6 });
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw);
}
