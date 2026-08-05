import { Container } from "pixi.js";

import type { SceneEffect } from "../model";
import { createAuroraEffect } from "./aurora";
import { createBatsEffect } from "./bats";
import { createBubblesEffect } from "./bubbles";
import { createDustEffect } from "./dust";
import { createEmbersEffect } from "./embers";
import { createFireEffect } from "./fire";
import { createFirefliesEffect } from "./fireflies";
import { createLeavesEffect } from "./leaves";
import { createLightEffect } from "./light";
import { createLightningEffect } from "./lightning";
import { createPortalEffect } from "./portal";
import { createRainEffect } from "./rain";
import { createRippleEffect } from "./ripple";
import { createSmokeEffect } from "./smoke";
import { createSnowEffect } from "./snow";
import { createSparkleEffect } from "./sparkle";

export function createEffectContainer(
  effect: SceneEffect,
  worldWidth: number,
  worldHeight: number,
): Container | null {
  switch (effect.type) {
    case "rain":
      return createRainEffect(effect, worldWidth, worldHeight);
    case "snow":
      return createSnowEffect(effect, worldWidth, worldHeight);
    case "fire":
      return createFireEffect(effect, worldWidth, worldHeight);
    case "smoke":
      return createSmokeEffect(effect, worldWidth, worldHeight);
    case "sparkle":
      return createSparkleEffect(effect, worldWidth, worldHeight);
    case "light":
      return createLightEffect(effect, worldWidth, worldHeight);
    case "embers":
      return createEmbersEffect(effect, worldWidth, worldHeight);
    case "fireflies":
      return createFirefliesEffect(effect, worldWidth, worldHeight);
    case "dust":
      return createDustEffect(effect, worldWidth, worldHeight);
    case "leaves":
      return createLeavesEffect(effect, worldWidth, worldHeight);
    case "bubbles":
      return createBubblesEffect(effect, worldWidth, worldHeight);
    case "lightning":
      return createLightningEffect(effect, worldWidth, worldHeight);
    case "aurora":
      return createAuroraEffect(effect, worldWidth, worldHeight);
    case "portal":
      return createPortalEffect(effect, worldWidth, worldHeight);
    case "ripple":
      return createRippleEffect(effect, worldWidth, worldHeight);
    case "bats":
      return createBatsEffect(effect, worldWidth, worldHeight);
    default:
      return null;
  }
}
