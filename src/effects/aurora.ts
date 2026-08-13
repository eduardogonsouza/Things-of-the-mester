import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import { effectQualityMultiplier } from "./qualityProfile";
import {
  attachEffectUpdater,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

export function createAuroraEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const graphics = new Graphics();
  const quality = effectQualityMultiplier();
  let elapsed = Math.random() * 50;

  container.label = `effect:${effect.id}:aurora`;
  container.alpha = effect.opacity;
  container.blendMode = "add";
  container.addChild(graphics);

  const draw = (deltaSeconds: number) => {
    elapsed += deltaSeconds * (0.25 + effect.intensity * 0.65);
    graphics.clear();
    const segments = quality < 0.7 ? 18 : 34;
    const bandCount = quality < 0.7 ? 3 : 5;
    for (let band = 0; band < bandCount; band += 1) {
      const points: number[] = [];
      for (let index = 0; index <= segments; index += 1) {
        const x = (index / segments) * worldWidth;
        const y =
          worldHeight * (0.12 + band * 0.055) +
          Math.sin(index * 0.46 + elapsed + band * 0.7) *
            (24 + effect.intensity * 34) +
          Math.sin(index * 0.13 - elapsed * 1.4) * 18;
        points.push(x, y);
      }
      graphics.poly(points).stroke({
        color: band % 2 === 0 ? effect.color : "#7ca8ff",
        width: 20 + (bandCount - 1 - band) * 9,
        alpha: 0.055 + (bandCount - 1 - band) * 0.013,
      });
      graphics.poly(points).stroke({
        color: effect.color,
        width: 2.2,
        alpha: 0.16,
      });
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw, {
    bounds: worldBounds(worldWidth, worldHeight),
  });
}
