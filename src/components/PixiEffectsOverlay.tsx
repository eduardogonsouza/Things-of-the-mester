import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Container, type Ticker } from "pixi.js";

import type { SceneEffect } from "../model";
import { createEffectContainer } from "../effects/createEffectContainer";
import {
  applyEffectsDensity,
  destroyEffectContainer,
  updateEffects,
  type EffectBounds,
} from "../effects/updateEffects";
import {
  createDensityGovernor,
  selectQualityProfile,
  withQualityProfile,
} from "../effects/qualityProfile";
import { usePixiApp } from "../hooks/usePixiApp";
import type { Viewport } from "./TabletopStage";

interface PixiEffectsOverlayProps {
  width: number;
  height: number;
  viewport: Viewport;
  onRegisterViewport?: (apply: ((next: Viewport) => void) | null) => void;
  onRegisterInteraction?: (apply: ((active: boolean) => void) | null) => void;
  effects: SceneEffect[];
  worldWidth: number;
  worldHeight: number;
  performanceMode?: boolean;
}

const CULLING_MARGIN_RATIO = 0.2;

function visibleWorldBounds(
  viewport: Viewport,
  width: number,
  height: number,
): EffectBounds {
  const scale = Math.max(0.05, viewport.scale);
  const marginX = (width / scale) * CULLING_MARGIN_RATIO;
  const marginY = (height / scale) * CULLING_MARGIN_RATIO;
  return {
    left: -viewport.x / scale - marginX,
    top: -viewport.y / scale - marginY,
    right: (width - viewport.x) / scale + marginX,
    bottom: (height - viewport.y) / scale + marginY,
  };
}

function effectSignature(effects: SceneEffect[]): string {
  return JSON.stringify(
    effects
      .filter((effect) => effect.enabled)
      .map((effect) => [
        effect.id,
        effect.type,
        effect.intensity,
        effect.opacity,
        effect.color,
        effect.position?.x ?? null,
        effect.position?.y ?? null,
        effect.radius,
      ]),
  );
}

function PixiEffectsOverlayInner({
  width,
  height,
  viewport,
  onRegisterViewport,
  onRegisterInteraction,
  effects,
  worldWidth,
  worldHeight,
  performanceMode = false,
}: PixiEffectsOverlayProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<Container | null>(null);
  const interactionRef = useRef(false);
  const syncTickerRef = useRef<(() => void) | null>(null);
  const visibleBoundsRef = useRef<EffectBounds | null>(null);
  const enabledEffectsRef = useRef<SceneEffect[]>([]);
  const signature = effectSignature(effects);
  enabledEffectsRef.current = effects.filter((effect) => effect.enabled);
  const profile = useMemo(
    () => selectQualityProfile(enabledEffectsRef.current, performanceMode),
    [performanceMode, signature],
  );
  const { app, canvas, defaultFps, ready, resolution } = usePixiApp({
    width,
    height,
    maxResolution: profile.maxResolution,
    pixelBudget: profile.pixelBudget,
    antialias: profile.antialias,
    lowPower: performanceMode,
  });
  const targetFps = Math.min(defaultFps, profile.targetFps);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !canvas) {
      return;
    }
    canvas.setAttribute("aria-hidden", "true");
    canvas.dataset.resolution = resolution.toFixed(2);
    host.appendChild(canvas);
    return () => {
      if (canvas.parentElement === host) {
        host.removeChild(canvas);
      }
    };
  }, [canvas, resolution]);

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
    visibleBoundsRef.current = visibleWorldBounds(viewport, width, height);
  }, [height, viewport, width]);

  useLayoutEffect(() => {
    if (!onRegisterViewport) {
      return;
    }
    const apply = (next: Viewport) => {
      const world = worldRef.current;
      if (!world || world.destroyed) {
        return;
      }
      world.position.set(next.x, next.y);
      world.scale.set(next.scale);
      visibleBoundsRef.current = visibleWorldBounds(next, width, height);
      if (app && !app.ticker.started) {
        app.render();
      }
    };
    onRegisterViewport(apply);
    return () => onRegisterViewport(null);
  }, [app, height, onRegisterViewport, ready, width]);

  useLayoutEffect(() => {
    if (!onRegisterInteraction) {
      return;
    }
    const apply = (active: boolean) => {
      interactionRef.current = active;
      syncTickerRef.current?.();
      if (active && app) {
        app.render();
      }
    };
    onRegisterInteraction(apply);
    return () => {
      interactionRef.current = false;
      onRegisterInteraction(null);
    };
  }, [app, onRegisterInteraction, ready]);

  useEffect(() => {
    const world = worldRef.current;
    if (!world || !app || !ready) {
      return;
    }
    const effectContainers = withQualityProfile(profile, () =>
      enabledEffectsRef.current
        .map((effect) => createEffectContainer(effect, worldWidth, worldHeight))
        .filter((container): container is Container => container !== null),
    );
    if (effectContainers.length > 0) {
      world.addChild(...effectContainers);
    }
    let accumulatedSeconds = 0;
    const intervalSeconds = 1 / Math.max(1, targetFps);
    const governor = createDensityGovernor(targetFps);
    const tick = (ticker: Ticker) => {
      accumulatedSeconds += ticker.deltaMS / 1000;
      if (accumulatedSeconds < intervalSeconds) {
        return;
      }
      if (governor.sample(ticker.FPS)) {
        applyEffectsDensity(world, governor.density());
      }
      updateEffects(world, accumulatedSeconds, visibleBoundsRef.current);
      accumulatedSeconds = 0;
    };
    let running = false;
    const shouldRun = () =>
      effectContainers.length > 0 &&
      !interactionRef.current &&
      globalThis.document?.visibilityState !== "hidden";
    const syncTickerState = () => {
      const next = shouldRun();
      if (next === running) {
        return;
      }
      running = next;
      if (next) {
        app.ticker.maxFPS = targetFps;
        app.ticker.add(tick);
        app.ticker.start();
      } else {
        app.ticker.remove(tick);
        app.ticker.stop();
      }
    };
    syncTickerRef.current = syncTickerState;
    syncTickerState();
    globalThis.document?.addEventListener("visibilitychange", syncTickerState);
    return () => {
      globalThis.document?.removeEventListener(
        "visibilitychange",
        syncTickerState,
      );
      if (syncTickerRef.current === syncTickerState) {
        syncTickerRef.current = null;
      }
      app.ticker.remove(tick);
      if (running) {
        app.ticker.stop();
      }
      for (const container of effectContainers) {
        if (container.parent === world) {
          world.removeChild(container);
        }
        destroyEffectContainer(container);
      }
    };
  }, [app, profile, ready, signature, targetFps, worldHeight, worldWidth]);

  return (
    <div ref={hostRef} className="pixi-effects-overlay" aria-hidden="true" />
  );
}

export const PixiEffectsOverlay = memo(PixiEffectsOverlayInner);
