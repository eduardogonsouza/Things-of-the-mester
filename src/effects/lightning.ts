import { Container, Graphics } from "pixi.js";

import type { Point, SceneEffect } from "../model";
import { effectQualityMultiplier } from "./qualityProfile";
import {
  attachEffectUpdater,
  radialBounds,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface LightningPath {
  points: number[];
  width: number;
  alpha: number;
}

export function createLightningEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const graphics = new Graphics();
  const quality = effectQualityMultiplier();
  let timeUntilStrike = 0.15 + Math.random() * 0.8;
  let flashRemaining = 0;
  let paths: LightningPath[] = [];

  const createStrike = () => {
    const target = effect.position ?? {
      x: worldWidth * (0.15 + Math.random() * 0.7),
      y: worldHeight * (0.58 + Math.random() * 0.32),
    };
    const start: Point = {
      x: target.x + (Math.random() - 0.5) * worldWidth * 0.22,
      y: 0,
    };
    const main: Point[] = [start];
    const segments =
      (quality < 0.7 ? 7 : 12) +
      Math.round(effect.intensity * (quality < 0.7 ? 4 : 8));
    for (let index = 1; index <= segments; index += 1) {
      const progress = index / segments;
      main.push({
        x:
          start.x +
          (target.x - start.x) * progress +
          (index === segments ? 0 : (Math.random() - 0.5) * 70),
        y: target.y * progress,
      });
    }

    paths = [
      {
        points: main.flatMap((point) => [point.x, point.y]),
        width: 2.2 + effect.intensity * 2.6,
        alpha: 1,
      },
    ];
    for (
      let index = 3;
      index < main.length - 2;
      index += quality < 0.7 ? 5 : 3
    ) {
      if (Math.random() > 0.68 + effect.intensity * 0.18) continue;
      const origin = main[index];
      const branch: Point[] = [origin];
      const direction = Math.random() < 0.5 ? -1 : 1;
      for (let step = 1; step <= 4; step += 1) {
        branch.push({
          x: origin.x + direction * step * (18 + Math.random() * 18),
          y: origin.y + step * (12 + Math.random() * 17),
        });
      }
      paths.push({
        points: branch.flatMap((point) => [point.x, point.y]),
        width: 1.1 + effect.intensity,
        alpha: 0.68,
      });
    }
    flashRemaining = 0.09 + effect.intensity * 0.1;
    timeUntilStrike = 0.45 + Math.random() * (2.8 - effect.intensity * 2.15);
  };

  container.label = `effect:${effect.id}:lightning`;
  container.blendMode = "add";
  container.addChild(graphics);

  let painted = false;

  const draw = (deltaSeconds: number) => {
    if (effect.intensity <= 0) return;
    timeUntilStrike -= deltaSeconds;
    if (timeUntilStrike <= 0) createStrike();
    if (flashRemaining <= 0) {
      if (painted) {
        graphics.clear();
        painted = false;
      }
      return;
    }
    graphics.clear();
    painted = true;
    flashRemaining -= deltaSeconds;
    const flash = Math.max(0, flashRemaining / (0.09 + effect.intensity * 0.1));
    for (const path of paths) {
      graphics.poly(path.points).stroke({
        color: effect.color,
        width: path.width,
        alpha: path.alpha * flash,
      });
      graphics.poly(path.points).stroke({
        color: "#ffffff",
        width: Math.max(0.7, path.width * 0.32),
        alpha: path.alpha * flash,
      });
    }
    container.alpha = effect.opacity;
  };

  return attachEffectUpdater(container, draw, {
    bounds: effect.position
      ? radialBounds(effect.position, Math.max(worldWidth, worldHeight) * 0.5)
      : worldBounds(worldWidth, worldHeight),
  });
}
