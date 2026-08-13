import { Container } from "pixi.js";

import type { SceneEffect } from "../model";
import {
  STREAK_CORE_WIDTH,
  TEXTURE_SIZE,
  discTexture,
  streakTexture,
} from "./effectTextures";
import { applyDensity, createSpriteField, scaleToRadius } from "./spriteField";
import { particleDensityMultiplier } from "./qualityProfile";
import {
  attachEffectUpdater,
  radialBounds,
  worldBounds,
  type AnimatedEffectContainer,
} from "./updateEffects";

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  lifetime: number;
  size: number;
  phase: number;
}

export function createEmbersEffect(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): AnimatedEffectContainer {
  const container = new Container();
  const count = Math.round(
    effect.intensity * 150 * particleDensityMultiplier(),
  );
  const radius = Math.max(24, effect.radius);

  const reset = (particle: EmberParticle, initial = false) => {
    particle.x = effect.position
      ? effect.position.x + (Math.random() - 0.5) * radius
      : Math.random() * worldWidth;
    particle.y = effect.position ? effect.position.y : worldHeight;
    particle.vx = (Math.random() - 0.5) * 24;
    particle.vy = -(35 + Math.random() * 90 + effect.intensity * 50);
    particle.lifetime = 1.3 + Math.random() * 2.8;
    particle.age = initial ? Math.random() * particle.lifetime : 0;
    particle.size = 0.8 + Math.random() * 2.5;
    particle.phase = Math.random() * Math.PI * 2;
  };

  const particles = Array.from({ length: count }, () => {
    const particle: EmberParticle = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      lifetime: 1,
      size: 1,
      phase: 0,
    };
    reset(particle, true);
    return particle;
  });

  container.label = `effect:${effect.id}:embers`;
  container.alpha = effect.opacity;
  container.blendMode = "add";

  const tails = createSpriteField(
    container,
    streakTexture(),
    count,
    effect.color,
  );
  const cores = createSpriteField(container, discTexture(), count, effect.color);

  const configureTail = (index: number) => {
    const particle = particles[index];
    const tail = tails[index];
    const spanX = -particle.vx * 0.035;
    const spanY = particle.size * 3;
    tail.rotation = -Math.atan2(spanX, spanY);
    tail.scale.set(
      (particle.size * 0.55) / STREAK_CORE_WIDTH,
      Math.hypot(spanX, spanY) / TEXTURE_SIZE,
    );
  };

  particles.forEach((particle, index) => {
    cores[index].scale.set(scaleToRadius(particle.size));
    configureTail(index);
  });
  let activeCount = count;

  const draw = (deltaSeconds: number) => {
    for (let index = 0; index < activeCount; index += 1) {
      const particle = particles[index];
      particle.age += deltaSeconds;
      if (particle.age >= particle.lifetime) {
        reset(particle);
        cores[index].scale.set(scaleToRadius(particle.size));
        configureTail(index);
      }
      const progress = particle.age / particle.lifetime;
      particle.phase += deltaSeconds * 3;
      particle.x +=
        (particle.vx + Math.sin(particle.phase) * 10) * deltaSeconds;
      particle.y += particle.vy * deltaSeconds;
      const alpha = Math.max(
        0,
        (1 - progress) * (0.65 + Math.sin(particle.phase) * 0.25),
      );
      const core = cores[index];
      core.position.set(particle.x, particle.y);
      core.alpha = alpha;

      const tail = tails[index];
      tail.position.set(
        particle.x - particle.vx * 0.0175,
        particle.y + particle.size * 2.5,
      );
      tail.alpha = alpha * 0.4;
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw, {
    bounds: effect.position
      ? radialBounds(effect.position, radius + 320)
      : worldBounds(worldWidth, worldHeight),
    applyDensity: (density) => {
      applyDensity(tails, density);
      activeCount = applyDensity(cores, density);
    },
  });
}
