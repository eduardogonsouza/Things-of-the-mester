import { Container, Graphics } from "pixi.js";

import type { SceneEffect } from "../model";
import {
  attachEffectUpdater,
  particleDensityMultiplier,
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
  const graphics = new Graphics();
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
  container.addChild(graphics);

  const draw = (deltaSeconds: number) => {
    graphics.clear();
    for (const particle of particles) {
      particle.age += deltaSeconds;
      if (particle.age >= particle.lifetime) {
        reset(particle);
      }
      const progress = particle.age / particle.lifetime;
      particle.phase += deltaSeconds * 3;
      particle.x +=
        (particle.vx + Math.sin(particle.phase) * 10) * deltaSeconds;
      particle.y += particle.vy * deltaSeconds;
      const alpha = Math.max(0, (1 - progress) * (0.65 + Math.sin(particle.phase) * 0.25));
      graphics.circle(particle.x, particle.y, particle.size).fill({
        color: effect.color,
        alpha,
      });
      graphics
        .moveTo(particle.x, particle.y + particle.size)
        .lineTo(particle.x - particle.vx * 0.035, particle.y + particle.size * 4)
        .stroke({ color: effect.color, width: particle.size * 0.55, alpha: alpha * 0.4 });
    }
  };

  draw(0);
  return attachEffectUpdater(container, draw);
}
