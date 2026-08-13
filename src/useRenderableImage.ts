import { useEffect, useRef, useState } from "react";

import {
  decodeGifFrames,
  type DecodedGifFramePayload,
  type DecodedGifPayload,
  type GifDecodeWorkerRequest,
  type GifDecodeWorkerResponse,
} from "./assets/gifDecoder";
import {
  getLocalImageAssetOriginalBlob,
  isLocalAssetUri,
} from "./assets/localAssetRegistry";
import { useDocumentVisible } from "./assets/useDocumentVisible";
import { isGifImageSource } from "./files";
import { useLoadedImage } from "./useLoadedImage";

type RenderableImage = HTMLImageElement | HTMLCanvasElement;

interface AnimatedImageSubscriber {
  callback: (canvas: HTMLCanvasElement, frameIndex: number) => void;
  frameInterval: number;
  lastFrameAt: number;
}

interface AnimatedImageEntry {
  source: string;
  canvas: HTMLCanvasElement;
  subscribers: Set<AnimatedImageSubscriber>;
  active: boolean;
  releaseTimer: number | null;
  cleanupPlayback: (() => void) | null;
}

interface DecodedGifFrame {
  frame: Omit<DecodedGifFramePayload, "patch">;
  imageData: ImageData;
}

export const MAX_FALLBACK_GIF_BYTES = 96 * 1024 * 1024;
export const MAX_TOTAL_FALLBACK_GIF_BYTES = 192 * 1024 * 1024;
const animatedImageCache = new Map<string, AnimatedImageEntry>();
let fallbackGifBytesInUse = 0;

function safeFrameRate(frameRate: number): number {
  return Math.min(Math.max(frameRate, 1), 60);
}

function maximumRequestedFrameRate(entry: AnimatedImageEntry): number {
  let maximum = 1;
  for (const subscriber of entry.subscribers) {
    maximum = Math.max(maximum, 1000 / subscriber.frameInterval);
  }
  return safeFrameRate(maximum);
}

function publishFrame(entry: AnimatedImageEntry, frameIndex: number): void {
  const timestamp = performance.now();
  for (const subscriber of entry.subscribers) {
    if (timestamp - subscriber.lastFrameAt < subscriber.frameInterval) {
      continue;
    }
    subscriber.lastFrameAt = timestamp;
    subscriber.callback(entry.canvas, frameIndex);
  }
}

async function readAnimatedSource(source: string): Promise<ArrayBuffer> {
  if (isLocalAssetUri(source)) {
    const blob = await getLocalImageAssetOriginalBlob(source);
    if (!blob) {
      throw new Error("O asset local do GIF não está disponível.");
    }
    return blob.arrayBuffer();
  }
  const response = await fetch(source);
  if (!response.ok) {
    throw new Error("Não foi possível abrir o GIF.");
  }
  return response.arrayBuffer();
}

function scheduleNextFrame(
  entry: AnimatedImageEntry,
  callback: () => void,
  delay: number,
): number {
  return window.setTimeout(callback, Math.max(0, delay));
}

async function startWebCodecsPlayback(
  entry: AnimatedImageEntry,
  data: ArrayBuffer,
): Promise<boolean> {
  if (typeof globalThis.ImageDecoder !== "function" || !entry.active) {
    return false;
  }

  try {
    if (!(await globalThis.ImageDecoder.isTypeSupported("image/gif"))) {
      return false;
    }
  } catch {
    return false;
  }

  let decoder: ImageDecoder;
  try {
    decoder = new ImageDecoder({
      data,
      type: "image/gif",
      preferAnimation: true,
    });
  } catch {
    return false;
  }
  let stopped = false;
  let timer: number | null = null;
  entry.cleanupPlayback = () => {
    stopped = true;
    if (timer !== null) {
      window.clearTimeout(timer);
    }
    decoder.close();
  };

  try {
    await decoder.tracks.ready;
    const frameCount = decoder.tracks.selectedTrack?.frameCount ?? 0;
    if (frameCount < 1 || stopped || !entry.active) {
      entry.cleanupPlayback?.();
      return frameCount < 1 ? false : true;
    }

    const context = entry.canvas.getContext("2d");
    if (!context) {
      entry.cleanupPlayback();
      return false;
    }

    let frameIndex = 0;
    const drawNextFrame = async () => {
      if (stopped || !entry.active || entry.subscribers.size === 0) {
        return;
      }

      const startedAt = performance.now();
      try {
        const result = await decoder.decode({
          frameIndex,
          completeFramesOnly: true,
        });
        if (stopped || !entry.active) {
          result.image.close();
          return;
        }

        const width = result.image.displayWidth;
        const height = result.image.displayHeight;
        if (entry.canvas.width !== width || entry.canvas.height !== height) {
          entry.canvas.width = width;
          entry.canvas.height = height;
        }
        context.clearRect(0, 0, width, height);
        context.drawImage(result.image, 0, 0, width, height);
        const duration = result.image.duration;
        result.image.close();
        publishFrame(entry, frameIndex);

        frameIndex = (frameIndex + 1) % frameCount;
        const decoderDelay = duration && duration > 0 ? duration / 1000 : 100;
        const delay = Math.max(
          decoderDelay,
          1000 / maximumRequestedFrameRate(entry),
        );
        timer = scheduleNextFrame(
          entry,
          () => void drawNextFrame(),
          delay - (performance.now() - startedAt),
        );
      } catch (error) {
        if (!stopped && entry.active) {
          console.warn("Animated GIF playback stopped.", error);
        }
      }
    };

    void drawNextFrame();
    return true;
  } catch {
    entry.cleanupPlayback();
    entry.cleanupPlayback = null;
    return false;
  }
}

function materializeFrames(payload: DecodedGifPayload): DecodedGifFrame[] {
  return payload.frames.map(({ patch, ...frame }) => ({
    frame,
    imageData: new ImageData(
      new Uint8ClampedArray(patch),
      frame.dims.width,
      frame.dims.height,
    ),
  }));
}

function drawStaticFallback(
  entry: AnimatedImageEntry,
  payload: DecodedGifPayload,
): void {
  const decodedFrame = materializeFrames(payload)[0];
  if (!decodedFrame) {
    throw new Error("O GIF não contém quadros válidos.");
  }
  entry.canvas.width = payload.width;
  entry.canvas.height = payload.height;
  const context = entry.canvas.getContext("2d");
  if (!context) {
    throw new Error("O navegador não conseguiu renderizar o GIF.");
  }
  const frame = decodedFrame.frame;
  context.putImageData(
    decodedFrame.imageData,
    frame.dims.left,
    frame.dims.top,
  );
  publishFrame(entry, 0);
}

async function decodeGifOffMainThread(
  entry: AnimatedImageEntry,
  data: ArrayBuffer,
  maxDecodedBytes: number,
): Promise<DecodedGifPayload> {
  if (typeof Worker !== "function") {
    return decodeGifFrames(data, maxDecodedBytes);
  }

  let workerReportedDecodeFailure = false;
  try {
    const worker = new Worker(
      new URL("./assets/gifDecode.worker.ts", import.meta.url),
      { type: "module", name: "tabletop-gif-decoder" },
    );
    let rejectPending: ((error: Error) => void) | null = null;
    const cleanup = () => {
      worker.terminate();
      rejectPending?.(new Error("A decodificação do GIF foi cancelada."));
      rejectPending = null;
    };
    entry.cleanupPlayback = cleanup;

    try {
      return await new Promise<DecodedGifPayload>((resolve, reject) => {
        rejectPending = reject;
        worker.onmessage = (event: MessageEvent<GifDecodeWorkerResponse>) => {
          rejectPending = null;
          worker.terminate();
          if (event.data.ok) {
            resolve(event.data.payload);
          } else {
            workerReportedDecodeFailure = true;
            reject(new Error(event.data.error));
          }
        };
        worker.onerror = () => {
          rejectPending = null;
          worker.terminate();
          reject(new Error("O worker não conseguiu decodificar o GIF."));
        };
        const workerData = data.slice(0);
        const request: GifDecodeWorkerRequest = {
          data: workerData,
          maxDecodedBytes,
        };
        worker.postMessage(request, [workerData]);
      });
    } finally {
      if (entry.cleanupPlayback === cleanup) {
        entry.cleanupPlayback = null;
      }
    }
  } catch (error) {
    if (!entry.active) {
      throw new Error("A decodificação do GIF foi cancelada.");
    }
    if (workerReportedDecodeFailure) {
      throw error;
    }
    return decodeGifFrames(data, maxDecodedBytes);
  }
}

async function startGifuctPlayback(
  entry: AnimatedImageEntry,
  data: ArrayBuffer,
): Promise<void> {
  const maxDecodedBytes = Math.min(
    MAX_FALLBACK_GIF_BYTES,
    Math.max(0, MAX_TOTAL_FALLBACK_GIF_BYTES - fallbackGifBytesInUse),
  );
  const payload = await decodeGifOffMainThread(
    entry,
    data,
    maxDecodedBytes,
  );
  if (!entry.active) {
    return;
  }
  if (
    payload.staticOnly ||
    fallbackGifBytesInUse + payload.decodedBytes >
      MAX_TOTAL_FALLBACK_GIF_BYTES
  ) {
    drawStaticFallback(entry, payload);
    return;
  }

  const frames = materializeFrames(payload);
  if (frames.length === 0) {
    throw new Error("O GIF não contém quadros válidos.");
  }

  fallbackGifBytesInUse += payload.decodedBytes;
  entry.canvas.width = payload.width;
  entry.canvas.height = payload.height;
  const context = entry.canvas.getContext("2d");
  const patchCanvas = document.createElement("canvas");
  const patchContext = patchCanvas.getContext("2d");
  if (!context || !patchContext) {
    fallbackGifBytesInUse -= payload.decodedBytes;
    throw new Error("O navegador não conseguiu renderizar o GIF.");
  }

  let stopped = false;
  let timer: number | null = null;
  let frameIndex = 0;
  let previousFrame: DecodedGifFrame["frame"] | null = null;
  let restoreSnapshot: ImageData | null = null;
  entry.cleanupPlayback = () => {
    stopped = true;
    if (timer !== null) {
      window.clearTimeout(timer);
    }
    fallbackGifBytesInUse = Math.max(
      0,
      fallbackGifBytesInUse - payload.decodedBytes,
    );
    entry.canvas.width = 0;
    entry.canvas.height = 0;
    patchCanvas.width = 0;
    patchCanvas.height = 0;
  };

  const drawNextFrame = () => {
    if (stopped || !entry.active || entry.subscribers.size === 0) {
      return;
    }

    const startedAt = performance.now();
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

    const decodedFrame = frames[frameIndex];
    const frame = decodedFrame.frame;
    restoreSnapshot =
      frame.disposalType === 3
        ? context.getImageData(0, 0, entry.canvas.width, entry.canvas.height)
        : null;
    if (
      patchCanvas.width !== frame.dims.width ||
      patchCanvas.height !== frame.dims.height
    ) {
      patchCanvas.width = frame.dims.width;
      patchCanvas.height = frame.dims.height;
    }
    patchContext.clearRect(0, 0, patchCanvas.width, patchCanvas.height);
    patchContext.putImageData(decodedFrame.imageData, 0, 0);
    context.drawImage(patchCanvas, frame.dims.left, frame.dims.top);
    previousFrame = frame;
    publishFrame(entry, frameIndex);

    const delay = Math.max(
      frame.delay || 100,
      1000 / maximumRequestedFrameRate(entry),
    );
    frameIndex = (frameIndex + 1) % frames.length;
    timer = scheduleNextFrame(
      entry,
      drawNextFrame,
      delay - (performance.now() - startedAt),
    );
  };

  drawNextFrame();
}

async function startAnimatedImage(entry: AnimatedImageEntry): Promise<void> {
  try {
    const data = await readAnimatedSource(entry.source);
    if (!entry.active) {
      return;
    }
    if (await startWebCodecsPlayback(entry, data)) {
      return;
    }
    if (entry.active) {
      await startGifuctPlayback(entry, data);
    }
  } catch (error) {
    if (entry.active) {
      console.warn("Animated GIF is unavailable.", error);
    }
  }
}

function createAnimatedImageEntry(source: string): AnimatedImageEntry {
  const entry: AnimatedImageEntry = {
    source,
    canvas: document.createElement("canvas"),
    subscribers: new Set(),
    active: true,
    releaseTimer: null,
    cleanupPlayback: null,
  };
  animatedImageCache.set(source, entry);
  void startAnimatedImage(entry);
  return entry;
}

function acquireAnimatedImage(
  source: string,
  maxFrameRate: number,
  callback: (canvas: HTMLCanvasElement, frameIndex: number) => void,
): () => void {
  const entry =
    animatedImageCache.get(source) ?? createAnimatedImageEntry(source);
  if (entry.releaseTimer !== null) {
    window.clearTimeout(entry.releaseTimer);
    entry.releaseTimer = null;
  }

  const subscriber: AnimatedImageSubscriber = {
    callback,
    frameInterval: 1000 / safeFrameRate(maxFrameRate),
    lastFrameAt: -Infinity,
  };
  entry.subscribers.add(subscriber);
  if (entry.canvas.width > 0 && entry.canvas.height > 0) {
    subscriber.lastFrameAt = performance.now();
    subscriber.callback(entry.canvas, 0);
  }

  return () => {
    entry.subscribers.delete(subscriber);
    if (entry.subscribers.size > 0 || entry.releaseTimer !== null) {
      return;
    }
    entry.releaseTimer = window.setTimeout(() => {
      entry.releaseTimer = null;
      if (entry.subscribers.size > 0) {
        return;
      }
      entry.active = false;
      entry.cleanupPlayback?.();
      entry.cleanupPlayback = null;
      entry.canvas.width = 0;
      entry.canvas.height = 0;
      animatedImageCache.delete(source);
    }, 0);
  };
}

export interface RenderableImageOptions {
  active?: boolean;
  suspendWhenDocumentHidden?: boolean;
  desiredMaxEdge?: number;
}

export function useRenderableImage(
  source: string | null,
  onFrame?: (image: RenderableImage, frameIndex: number) => void,
  maxFrameRate = 60,
  options: RenderableImageOptions = {},
): RenderableImage | null {
  const animatedGif = isGifImageSource(source);
  const documentVisible = useDocumentVisible(
    options.suspendWhenDocumentHidden ?? true,
  );
  const active = (options.active ?? true) && documentVisible;
  const staticImage = useLoadedImage(animatedGif ? null : source, {
    active,
    desiredMaxEdge: options.desiredMaxEdge,
    suspendWhenDocumentHidden: false,
  });
  const [gifCanvas, setGifCanvas] = useState<HTMLCanvasElement | null>(null);
  const onFrameRef = useRef(onFrame);

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  useEffect(() => {
    setGifCanvas(null);
    if (!source || !animatedGif || !active) {
      return;
    }

    let canvasPublished = false;
    return acquireAnimatedImage(source, maxFrameRate, (canvas, frameIndex) => {
      if (!canvasPublished) {
        canvasPublished = true;
        setGifCanvas(canvas);
      }
      onFrameRef.current?.(canvas, frameIndex);
    });
  }, [active, animatedGif, maxFrameRate, source]);

  return animatedGif ? gifCanvas : staticImage;
}

export function getAnimatedImageCacheStats(): {
  entries: number;
  decodedFallbackBytes: number;
  budgetBytes: number;
} {
  return {
    entries: animatedImageCache.size,
    decodedFallbackBytes: fallbackGifBytesInUse,
    budgetBytes: MAX_TOTAL_FALLBACK_GIF_BYTES,
  };
}
