import { memo, useEffect, useLayoutEffect, useRef } from "react";
import { Container, type Ticker } from "pixi.js";

import type { SceneEffect } from "../model";
import { createEffectContainer } from "../effects/createEffectContainer";
import {
  destroyEffectContainer,
  updateEffects,
} from "../effects/updateEffects";
import { usePixiApp } from "../hooks/usePixiApp";
import type { Viewport } from "./TabletopStage";

interface PixiEffectsOverlayProps {
  width: number;
  height: number;
  viewport: Viewport;
  effects: SceneEffect[];
  worldWidth: number;
  worldHeight: number;
  performanceMode?: boolean;
}

function PixiEffectsOverlayInner({
  width,
  height,
  viewport,
  effects,
  worldWidth,
  worldHeight,
  performanceMode = false,
}: PixiEffectsOverlayProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<Container | null>(null);
  const { app, canvas, ready } = usePixiApp({
    width,
    height,
    backgroundAlpha: 0,
    lowPower: performanceMode,
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !canvas) {
      return;
    }

    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);
    return () => {
      if (canvas.parentElement === host) {
        host.removeChild(canvas);
      }
    };
  }, [canvas]);

  useLayoutEffect(() => {
    if (!app || !ready) {
      return;
    }

    const world = new Container();
    world.label = "effects-world";
    world.position.set(viewport.x, viewport.y);
    world.scale.set(viewport.scale);
    app.stage.addChild(world);
    worldRef.current = world;

    return () => {
      worldRef.current = null;
      if (world.parent === app.stage) {
        app.stage.removeChild(world);
      }
      for (const child of [...world.children]) {
        destroyEffectContainer(child);
      }
      if (!world.destroyed) {
        world.destroy();
      }
    };
  }, [app, ready]);

  useLayoutEffect(() => {
    const world = worldRef.current;
    if (!world) {
      return;
    }
    world.position.set(viewport.x, viewport.y);
    world.scale.set(viewport.scale);
  }, [viewport.scale, viewport.x, viewport.y]);

  useEffect(() => {
    const world = worldRef.current;
    if (!world || !app || !ready) {
      return;
    }

    const effectContainers = effects
      .filter((effect) => effect.enabled)
      .map((effect) => createEffectContainer(effect, worldWidth, worldHeight))
      .filter((container): container is Container => container !== null);
    if (effectContainers.length > 0) {
      world.addChild(...effectContainers);
    }

    const tick = (ticker: Ticker) => {
      updateEffects(world, ticker.deltaMS / 1000);
    };
    app.ticker.add(tick);

    return () => {
      app.ticker.remove(tick);
      for (const container of effectContainers) {
        if (container.parent === world) {
          world.removeChild(container);
        }
        destroyEffectContainer(container);
      }
    };
  }, [app, effects, performanceMode, ready, worldHeight, worldWidth]);

  return (
    <div
      ref={hostRef}
      className="pixi-effects-overlay"
      aria-hidden="true"
    />
  );
}

export const PixiEffectsOverlay = memo(PixiEffectsOverlayInner);
