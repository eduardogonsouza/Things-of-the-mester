import { useEffect, useRef, useState } from "react";
import {
  decompressFrames,
  parseGIF,
  type ParsedFrame,
} from "gifuct-js";

import { isGifImageSource } from "./files";
import { useLoadedImage } from "./useLoadedImage";

type RenderableImage = HTMLImageElement | HTMLCanvasElement;

function normalizedDelay(
  delay: number | null | undefined,
  maxFrameRate: number,
): number {
  if (!Number.isFinite(delay) || !delay) {
    return 100;
  }

  return Math.min(Math.max(delay, 1000 / maxFrameRate), 60_000);
}

async function readDataUrl(source: string): Promise<ArrayBuffer> {
  const response = await fetch(source);
  if (!response.ok) {
    throw new Error("Não foi possível abrir o GIF.");
  }
  return response.arrayBuffer();
}

function framePatchCanvas(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  frame: ParsedFrame,
  imageData: ImageData,
): void {
  if (
    canvas.width !== frame.dims.width ||
    canvas.height !== frame.dims.height
  ) {
    canvas.width = frame.dims.width;
    canvas.height = frame.dims.height;
  }

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.putImageData(imageData, 0, 0);
}

export function useRenderableImage(
  source: string | null,
  onFrame?: (canvas: HTMLCanvasElement, frameIndex: number) => void,
  maxFrameRate = 60,
): RenderableImage | null {
  const animatedGif = isGifImageSource(source);
  // GIFs já são decodificados abaixo. Evitar um segundo decoder nativo reduz
  // bastante o consumo de memória em arquivos grandes.
  const fallbackImage = useLoadedImage(animatedGif ? null : source);
  const [gifCanvas, setGifCanvas] = useState<HTMLCanvasElement | null>(null);
  const onFrameRef = useRef(onFrame);

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  useEffect(() => {
    setGifCanvas(null);

    if (!source || !animatedGif) {
      return;
    }

    let active = true;
    let timer: number | null = null;

    const schedule = (callback: () => void, delay: number) => {
      timer = window.setTimeout(callback, Math.max(0, delay));
    };

    const startGifuctDecoder = (
      data: ArrayBuffer,
      canvas: HTMLCanvasElement,
      context: CanvasRenderingContext2D,
    ) => {
      const parsed = parseGIF(data);
      const frames = decompressFrames(parsed, true);
      if (frames.length === 0) {
        throw new Error("O GIF não contém quadros válidos.");
      }
      const frameImageData = frames.map((frame) => {
        // Normaliza o buffer uma única vez. Antes esta cópia acontecia dentro
        // do loop, gerando lixo e pausas de GC a cada quadro.
        const patch = new Uint8ClampedArray(frame.patch.length);
        patch.set(frame.patch);
        frame.patch = patch;
        return new ImageData(patch, frame.dims.width, frame.dims.height);
      });

      canvas.width = parsed.lsd.width;
      canvas.height = parsed.lsd.height;
      const patchCanvas = document.createElement("canvas");
      const patchContext = patchCanvas.getContext("2d");
      if (!patchContext) {
        throw new Error("O navegador não conseguiu compor os quadros do GIF.");
      }

      let frameIndex = 0;
      let previousFrame: ParsedFrame | null = null;
      let restoreSnapshot: ImageData | null = null;
      let canvasPublished = false;

      const drawFrame = () => {
        if (!active) {
          return;
        }

        if (document.hidden) {
          schedule(drawFrame, 250);
          return;
        }

        const frameStartedAt = performance.now();

        if (previousFrame?.disposalType === 2) {
          context.clearRect(
            previousFrame.dims.left,
            previousFrame.dims.top,
            previousFrame.dims.width,
            previousFrame.dims.height,
          );
        } else if (previousFrame?.disposalType === 3 && restoreSnapshot) {
          context.putImageData(restoreSnapshot, 0, 0);
        }

        const frame = frames[frameIndex];
        restoreSnapshot =
          frame.disposalType === 3
            ? context.getImageData(0, 0, canvas.width, canvas.height)
            : null;
        framePatchCanvas(
          patchCanvas,
          patchContext,
          frame,
          frameImageData[frameIndex],
        );
        context.drawImage(patchCanvas, frame.dims.left, frame.dims.top);
        previousFrame = frame;

        if (!canvasPublished) {
          canvasPublished = true;
          setGifCanvas(canvas);
        }
        onFrameRef.current?.(canvas, frameIndex);

        if (frames.length > 1) {
          const frameDelay = normalizedDelay(
            frame.delay,
            Math.min(Math.max(maxFrameRate, 1), 60),
          );
          frameIndex = (frameIndex + 1) % frames.length;
          schedule(drawFrame, frameDelay - (performance.now() - frameStartedAt));
        }
      };

      drawFrame();
    };

    void (async () => {
      try {
        const data = await readDataUrl(source);
        if (!active) {
          return;
        }

        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error("O navegador não conseguiu renderizar o GIF.");
        }

        startGifuctDecoder(data, canvas, context);
      } catch {
        if (active) {
          setGifCanvas(null);
        }
      }
    })();

    return () => {
      active = false;
      if (timer !== null) {
        window.clearTimeout(timer);
      }
    };
  }, [animatedGif, maxFrameRate, source]);

  return animatedGif ? (gifCanvas ?? fallbackImage) : fallbackImage;
}
