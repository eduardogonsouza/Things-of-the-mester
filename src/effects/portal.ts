import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import { discTexture } from "./effectTextures";
import { applyDensity, createSpriteField, scaleToRadius } from "./spriteField";
import { particleDensityMultiplier } from "./qualityProfile";
import {
  attachEffectUpdater,
  radialBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface PortalMote {
  angle: number;
  distance: number;
  speed: number;
  size: number;
}

const OUTER_SEGMENTS = 16;

export function createPortalEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const position = effect.position ?? { x: worldWidth / 2, y: worldHeight / 2 };
  const radius = Math.max(35, effect.radius);
  const moteCount = Math.round(
    (18 + effect.intensity * 50) * particleDensityMultiplier(),
  );
  const motes: PortalMote[] = Array.from({ length: moteCount }, () => ({
    angle: Math.random() * Math.PI * 2,
    distance: radius * (0.68 + Math.random() * 0.38),
    speed: 0.35 + Math.random() * 1.2,
    size: 1 + Math.random() * 3,
  }));
  let elapsed = Math.random() * 20;

  container.label = `effect:${effect.id}:portal`;
  container.position.set(position.x, position.y);
  container.alpha = effect.opacity;
  container.blendMode = "add";

  const outerRing = new Graphics();
  const innerRing = new Graphics();
  const core = new Graphics();
  for (let segment = 0; segment < OUTER_SEGMENTS; segment += 1) {
    const start = (segment / OUTER_SEGMENTS) * Math.PI * 2;
    outerRing.arc(0, 0, radius, start, start + 0.22).stroke({
      color: effect.color,
      width: 3 + (segment % 3),
      alpha: 0.48 + (segment % 2) * 0.24,
    });
    innerRing
      .arc(0, 0, radius * 0.72, -start, -start + 0.16)
      .stroke({ color: "#d9c8ff", width: 1.5, alpha: 0.5 });
  }
  core.circle(0, 0, radius * 0.52).fill({ color: effect.color, alpha: 1 });
  container.addChild(outerRing, innerRing, core);

  const motesLayer = new Container();
  container.addChild(motesLayer);
  const sprites = createSpriteField(
    motesLayer,
    discTexture(),
    moteCount,
    effect.color,
  );
  motes.forEach((mote, index) => {
    sprites[index].scale.set(scaleToRadius(mote.size));
    sprites[index].alpha = 0.76;
  });
  let activeCount = moteCount;

  const draw = (deltaSeconds: number) => {
    elapsed += deltaSeconds * (0.6 + effect.intensity * 1.4);
    outerRing.rotation = elapsed;
    innerRing.rotation = elapsed * 0.72;
    core.alpha = 0.055 + Math.sin(elapsed * 2.1) * 0.018;
    for (let index = 0; index < activeCount; index += 1) {
      const mote = motes[index];
      mote.angle += mote.speed * deltaSeconds * (0.6 + effect.intensity);
      const wobble = Math.sin(mote.angle * 2.3 + elapsed) * radius * 0.08;
      const distance = mote.distance + wobble;
      sprites[index].position.set(
        Math.cos(mote.angle) * distance,
        Math.sin(mote.angle) * distance * 0.72,
      );
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw, {
    bounds: radialBounds(position, radius * 1.4),
    applyDensity: (density) => {
      activeCount = applyDensity(sprites, density);
    },
  });
}
