import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import {
  attachEffectUpdater,
  radialBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

export function createLightEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const graphics = new Graphics();
  const position = effect.position ?? {
    x: worldWidth / 2,
    y: worldHeight / 2,
  };
  const radius = Math.max(20, effect.radius);
  let elapsed = Math.random() * 20;

  container.label = `effect:${effect.id}:light`;
  container.position.set(position.x, position.y);
  container.blendMode = "add";
  container.addChild(graphics);

  for (let step = 12; step >= 1; step -= 1) {
    const ratio = step / 12;
    graphics.circle(0, 0, radius * ratio).fill({
      color: effect.color,
      alpha: 0.018 + (1 - ratio) * 0.052,
    });
  }
  graphics.circle(0, 0, Math.max(4, radius * 0.08)).fill({
    color: "#fff7d1",
    alpha: 0.34,
  });

  const update = (deltaSeconds: number) => {
    elapsed += deltaSeconds;
    const flicker =
      Math.sin(elapsed * 11.3) * 0.016 + Math.sin(elapsed * 4.7) * 0.024;
    const pulse = 1 + flicker * (0.35 + effect.intensity);
    container.scale.set(pulse);
    container.alpha =
      effect.opacity *
      (0.92 + Math.sin(elapsed * 8.1) * 0.025 * effect.intensity);
  };

  update(0);
  return attachEffectUpdater(container, update, {
    bounds: radialBounds(position, radius * 1.2),
  });
}
