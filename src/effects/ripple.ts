import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import { attachEffectUpdater, type AnimatedEffectContainer } from "./updateEffects";

interface RippleRing {
  x: number;
  y: number;
  age: number;
  lifetime: number;
}

export function createRippleEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const graphics = new Graphics();
  const radius = Math.max(30, effect.radius);
  const count = Math.max(2, Math.round(3 + effect.intensity * 10));

  const reset = (ring: RippleRing, stagger = false) => {
    ring.x = effect.position
      ? effect.position.x + (Math.random() - 0.5) * radius * 0.2
      : Math.random() * worldWidth;
    ring.y = effect.position
      ? effect.position.y + (Math.random() - 0.5) * radius * 0.12
      : Math.random() * worldHeight;
    ring.lifetime = 1.6 + Math.random() * 1.4;
    ring.age = stagger ? Math.random() * ring.lifetime : 0;
  };
  const rings: RippleRing[] = Array.from({ length: count }, () => {
    const ring = { x: 0, y: 0, age: 0, lifetime: 1 };
    reset(ring, true);
    return ring;
  });

  container.label = `effect:${effect.id}:ripple`;
  container.alpha = effect.opacity;
  container.blendMode = "add";
  container.addChild(graphics);

  const draw = (deltaSeconds: number) => {
    graphics.clear();
    for (const ring of rings) {
      ring.age += deltaSeconds * (0.6 + effect.intensity * 0.8);
      if (ring.age >= ring.lifetime) reset(ring);
      const progress = ring.age / ring.lifetime;
      const ringRadius = radius * (0.08 + progress * 0.92);
      graphics.circle(ring.x, ring.y, ringRadius).stroke({
        color: effect.color,
        width: Math.max(0.8, 3.2 * (1 - progress)),
        alpha: Math.pow(1 - progress, 1.5) * 0.75,
      });
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw);
}
