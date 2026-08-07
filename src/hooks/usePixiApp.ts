import { useEffect, useRef, useState } from "react";
import { Application } from "pixi.js";

interface UsePixiAppOptions {
  width: number;
  height: number;
  backgroundAlpha?: number;
  lowPower?: boolean;
}

export function usePixiApp({
  width,
  height,
  backgroundAlpha = 0,
  lowPower = false,
}: UsePixiAppOptions) {
  const appRef = useRef<Application | null>(null);
  const [app, setApp] = useState<Application | null>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);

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
        antialias: !lowPower,
        autoDensity: true,
        resolution: lowPower ? 1 : Math.min(window.devicePixelRatio || 1, 2),
        preference: "webgl",
        powerPreference: lowPower ? "low-power" : "high-performance",
      })
      .then(() => {
        if (cancelled) {
          application.destroy({ removeView: true }, { children: true });
          return;
        }

        appRef.current = application;
        application.ticker.maxFPS = lowPower ? 24 : 60;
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
        // Consumer effects remove ticker callbacks during the same cleanup pass.
        // Destroying in a microtask keeps the ticker alive until those callbacks
        // have been detached, while still releasing the renderer immediately
        // after React finishes unmounting the overlay.
        queueMicrotask(() => {
          application.destroy({ removeView: true }, { children: true });
        });
      }
    };
    // The renderer is created once; dimension changes use renderer.resize below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backgroundAlpha, lowPower]);

  useEffect(() => {
    if (appRef.current && ready && width > 0 && height > 0) {
      appRef.current.renderer.resize(width, height);
    }
  }, [height, ready, width]);

  return { app, canvas, ready };
}
