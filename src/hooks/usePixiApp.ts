import { useEffect, useMemo, useRef, useState } from "react";
import { Application } from "pixi.js";

import { deviceIsLimited } from "../effects/qualityProfile";

interface UsePixiAppOptions {
  width: number;
  height: number;
  backgroundAlpha?: number;
  lowPower?: boolean;
  maxResolution: number;
  pixelBudget: number;
  antialias: boolean;
}

function adaptiveResolution(
  width: number,
  height: number,
  maxResolution: number,
  pixelBudget: number,
): number {
  if (typeof window === "undefined") {
    return 1;
  }
  const deviceRatio = Math.max(1, window.devicePixelRatio || 1);
  const area = Math.max(1, width * height);
  const budgetRatio = Math.sqrt(pixelBudget / area);
  return Math.max(0.75, Math.min(deviceRatio, maxResolution, budgetRatio));
}

function adaptiveFrameRate(lowPower: boolean): number {
  if (lowPower) {
    return 20;
  }
  return deviceIsLimited() ? 30 : 45;
}

export function usePixiApp({
  width,
  height,
  backgroundAlpha = 0,
  lowPower = false,
  maxResolution,
  pixelBudget,
  antialias,
}: UsePixiAppOptions) {
  const appRef = useRef<Application | null>(null);
  const [app, setApp] = useState<Application | null>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);
  const resolution = useMemo(
    () => adaptiveResolution(width, height, maxResolution, pixelBudget),
    [height, maxResolution, pixelBudget, width],
  );
  const defaultFps = adaptiveFrameRate(lowPower);

  useEffect(() => {
    if (width <= 0 || height <= 0) {
      return;
    }
    let cancelled = false;
    const application = new Application();
    void application
      .init({
        width,
        height,
        backgroundAlpha,
        antialias,
        autoDensity: true,
        autoStart: false,
        resolution,
        preference: "webgl",
        powerPreference: lowPower ? "low-power" : "high-performance",
      })
      .then(() => {
        if (cancelled) {
          application.destroy({ removeView: true }, { children: true });
          return;
        }
        appRef.current = application;
        application.ticker.maxFPS = defaultFps;
        application.ticker.stop();
        setApp(application);
        setCanvas(application.canvas as HTMLCanvasElement);
        setReady(true);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          console.warn("PixiJS effects overlay is unavailable.", error);
          setReady(false);
        }
      });

    return () => {
      cancelled = true;
      if (appRef.current === application) {
        appRef.current = null;
        setReady(false);
        setCanvas(null);
        setApp(null);
        queueMicrotask(() => {
          application.destroy({ removeView: true }, { children: true });
        });
      }
    };
  }, [backgroundAlpha, lowPower]);

  const lastSizeRef = useRef<{
    width: number;
    height: number;
    resolution: number;
  } | null>(null);
  useEffect(() => {
    const application = appRef.current;
    if (!application || !ready || width <= 0 || height <= 0) {
      return;
    }
    const previous = lastSizeRef.current;
    if (
      previous?.width === width &&
      previous.height === height &&
      previous.resolution === resolution
    ) {
      return;
    }
    lastSizeRef.current = { width, height, resolution };
    application.renderer.resize(width, height, resolution);
  }, [height, ready, resolution, width]);

  return { app, canvas, defaultFps, ready, resolution };
}
