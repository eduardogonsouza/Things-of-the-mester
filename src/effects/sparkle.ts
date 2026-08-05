import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import {
  attachEffectUpdater,
  particleDensityMultiplier,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface Sparkle {
  x: number;
  y: number;
  age: number;
  lifetime: number;
  size: number;
}

export function createSparkleEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const graphics = new Graphics();
  const count = Math.round(
    effect.intensity * 100 * particleDensityMultiplier(),
  );
  const radius = Math.max(20, effect.radius);

  const reset = (sparkle: Sparkle, initial = false) => {
    if (effect.position) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * radius;
      sparkle.x = effect.position.x + Math.cos(angle) * distance;
      sparkle.y = effect.position.y + Math.sin(angle) * distance;
    } else {
      sparkle.x = Math.random() * worldWidth;
      sparkle.y = Math.random() * worldHeight;
    }
    sparkle.lifetime = 0.7 + Math.random() * 2;
    sparkle.age = initial ? Math.random() * sparkle.lifetime : 0;
    sparkle.size = 1.5 + Math.random() * 4;
  };

  const sparkles: Sparkle[] = Array.from({ length: count }, () => {
    const sparkle: Sparkle = { x: 0, y: 0, age: 0, lifetime: 1, size: 2 };
    reset(sparkle, true);
    return sparkle;
  });

  container.label = `effect:${effect.id}:sparkle`;
  container.alpha = effect.opacity;
  container.blendMode = "add";
  container.addChild(graphics);

  const draw = (deltaSeconds: number) => {
    graphics.clear();
    for (const sparkle of sparkles) {
      sparkle.age += deltaSeconds;
      if (sparkle.age >= sparkle.lifetime) {
        reset(sparkle);
      }

      const progress = sparkle.age / sparkle.lifetime;
      const pulse = Math.sin(Math.PI * progress);
      const size = sparkle.size * (0.35 + pulse);
      graphics.circle(sparkle.x, sparkle.y, size).fill({
        color: effect.color,
        alpha: pulse,
      });
      if (size > 2.2) {
        graphics
          .moveTo(sparkle.x - size * 1.8, sparkle.y)
          .lineTo(sparkle.x + size * 1.8, sparkle.y)
          .moveTo(sparkle.x, sparkle.y - size * 1.8)
          .lineTo(sparkle.x, sparkle.y + size * 1.8)
          .stroke({ color: effect.color, width: 0.8, alpha: pulse * 0.65 });
      }
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw);
}
