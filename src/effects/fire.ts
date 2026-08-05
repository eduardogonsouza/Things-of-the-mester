import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import {
  attachEffectUpdater,
  particleDensityMultiplier,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  lifetime: number;
  size: number;
}

export function createFireEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const graphics = new Graphics();
  const count = Math.round(
    effect.intensity * 120 * particleDensityMultiplier(),
  );
  const radius = Math.max(12, effect.radius);

  const reset = (ember: Ember, initial = false) => {
    const localized = effect.position !== null;
    ember.x = localized
      ? effect.position!.x + (Math.random() - 0.5) * radius * 0.65
      : Math.random() * worldWidth;
    ember.y = localized ? effect.position!.y : worldHeight;
    ember.vx = (Math.random() - 0.5) * (34 + effect.intensity * 42);
    ember.vy = -(75 + Math.random() * 115 + effect.intensity * 75);
    ember.lifetime = 0.65 + Math.random() * 1.1;
    ember.age = initial ? Math.random() * ember.lifetime : 0;
    ember.size = 3 + Math.random() * 8 + effect.intensity * 3;
  };

  const embers: Ember[] = Array.from({ length: count }, () => {
    const ember: Ember = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      lifetime: 1,
      size: 4,
    };
    reset(ember, true);
    return ember;
  });

  container.label = `effect:${effect.id}:fire`;
  container.alpha = effect.opacity;
  container.blendMode = "add";
  container.addChild(graphics);

  const draw = (deltaSeconds: number) => {
    graphics.clear();
    for (const ember of embers) {
      ember.age += deltaSeconds;
      if (ember.age >= ember.lifetime) {
        reset(ember);
      }

      const progress = ember.age / ember.lifetime;
      ember.x += ember.vx * deltaSeconds;
      ember.y += ember.vy * deltaSeconds;
      ember.vx += Math.sin(ember.age * 16 + ember.x) * 12 * deltaSeconds;

      const size = Math.max(0.6, ember.size * (1 - progress * 0.78));
      const alpha = Math.max(0, 1 - progress);
      graphics.circle(ember.x, ember.y, size).fill({
        color: progress < 0.32 ? "#ffe27a" : effect.color,
        alpha,
      });
      if (progress < 0.42) {
        graphics.circle(ember.x, ember.y, size * 0.42).fill({
          color: "#fff4c2",
          alpha: alpha * 0.8,
        });
      }
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw);
}
