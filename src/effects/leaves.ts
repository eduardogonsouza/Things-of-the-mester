import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import {
  attachEffectUpdater,
  particleDensityMultiplier,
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
  const graphics = new Graphics();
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
  container.addChild(graphics);

  const draw = (deltaSeconds: number) => {
    graphics.clear();
    for (const leaf of leaves) {
      leaf.phase += deltaSeconds * (0.9 + Math.abs(leaf.spin));
      leaf.y += (leaf.speed + effect.intensity * 35) * deltaSeconds;
      leaf.x += Math.sin(leaf.phase) * leaf.sway * deltaSeconds;
      if (leaf.y - leaf.size > worldHeight) {
        leaf.y = -leaf.size - Math.random() * 80;
        leaf.x = Math.random() * worldWidth;
      }

      const angle = leaf.phase * leaf.spin;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const longX = cos * leaf.size;
      const longY = sin * leaf.size;
      const shortX = -sin * leaf.size * 0.42;
      const shortY = cos * leaf.size * 0.42;
      graphics
        .poly([
          leaf.x + longX,
          leaf.y + longY,
          leaf.x + shortX,
          leaf.y + shortY,
          leaf.x - longX,
          leaf.y - longY,
          leaf.x - shortX,
          leaf.y - shortY,
        ])
        .fill({ color: effect.color, alpha: 0.62 + Math.sin(leaf.phase) * 0.22 });
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw);
}
