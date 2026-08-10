import { useEffect, useRef, useState } from "react";
import {
  decompressFrame,
  parseGIF,
  type ParsedFrame,
} from "gifuct-js";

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
  frame: ParsedFrame;
  imageData: ImageData;
}

const MAX_FALLBACK_GIF_BYTES = 96 * 1024 * 1024;
const MAX_TOTAL_FALLBACK_GIF_BYTES = 192 * 1024 * 1024;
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

async function readDataUrl(source: string): Promise<ArrayBuffer> {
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
  if (
    typeof globalThis.ImageDecoder !== "function" ||
    !(await globalThis.ImageDecoder.isTypeSupported("image/gif")) ||
    !entry.active
  ) {
    return false;
  }

  const decoder = new ImageDecoder({
    data,
    type: "image/gif",
    preferAnimation: true,
  });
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

function decodedGifSize(parsed: ReturnType<typeof parseGIF>): number {
  let bytes = 0;
  for (const frame of parsed.frames) {
    if ("image" in frame) {
      bytes += frame.image.descriptor.width * frame.image.descriptor.height * 4;
    }
  }
  return bytes;
}

function decompressedFrames(
  parsed: ReturnType<typeof parseGIF>,
): DecodedGifFrame[] {
  const frames: DecodedGifFrame[] = [];
  for (const sourceFrame of parsed.frames) {
    if (!("image" in sourceFrame)) {
      continue;
    }

    const frame = decompressFrame(sourceFrame, parsed.gct, true);
    // `pixels` is an intermediate array of JS numbers. The RGBA patch is all
    // that playback needs and is four to eight times smaller in practice.
    frame.pixels = [];
    const patch = new Uint8ClampedArray(frame.patch.length);
    patch.set(frame.patch);
    frame.patch = patch;
    frames.push({
      frame,
      imageData: new ImageData(patch, frame.dims.width, frame.dims.height),
    });
  }
  return frames;
}

function drawStaticFallback(
  entry: AnimatedImageEntry,
  parsed: ReturnType<typeof parseGIF>,
): void {
  const sourceFrame = parsed.frames.find((frame) => "image" in frame);
  if (!sourceFrame || !("image" in sourceFrame)) {
    throw new Error("O GIF não contém quadros válidos.");
  }

  const frame = decompressFrame(sourceFrame, parsed.gct, true);
  frame.pixels = [];
  const patch = new Uint8ClampedArray(frame.patch.length);
  patch.set(frame.patch);
  frame.patch = patch;
  entry.canvas.width = parsed.lsd.width;
  entry.canvas.height = parsed.lsd.height;
  const context = entry.canvas.getContext("2d");
  if (!context) {
    throw new Error("O navegador não conseguiu renderizar o GIF.");
  }
  context.putImageData(
    new ImageData(patch, frame.dims.width, frame.dims.height),
    frame.dims.left,
    frame.dims.top,
  );
  publishFrame(entry, 0);
}

function startGifuctPlayback(
  entry: AnimatedImageEntry,
  data: ArrayBuffer,
): void {
  const parsed = parseGIF(data);
  const estimatedBytes = decodedGifSize(parsed);
  if (
    estimatedBytes > MAX_FALLBACK_GIF_BYTES ||
    fallbackGifBytesInUse + estimatedBytes > MAX_TOTAL_FALLBACK_GIF_BYTES
  ) {
    drawStaticFallback(entry, parsed);
    return;
  }

  const frames = decompressedFrames(parsed);
  if (frames.length === 0) {
    throw new Error("O GIF não contém quadros válidos.");
  }

  fallbackGifBytesInUse += estimatedBytes;
  entry.canvas.width = parsed.lsd.width;
  entry.canvas.height = parsed.lsd.height;
  const context = entry.canvas.getContext("2d");
  const patchCanvas = document.createElement("canvas");
  const patchContext = patchCanvas.getContext("2d");
  if (!context || !patchContext) {
    fallbackGifBytesInUse -= estimatedBytes;
    throw new Error("O navegador não conseguiu renderizar o GIF.");
  }

  let stopped = false;
  let timer: number | null = null;
  let frameIndex = 0;
  let previousFrame: ParsedFrame | null = null;
  let restoreSnapshot: ImageData | null = null;
  entry.cleanupPlayback = () => {
    stopped = true;
    if (timer !== null) {
      window.clearTimeout(timer);
    }
    fallbackGifBytesInUse = Math.max(
      0,
      fallbackGifBytesInUse - estimatedBytes,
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
    const data = await readDataUrl(entry.source);
    if (!entry.active) {
      return;
    }
    if (await startWebCodecsPlayback(entry, data)) {
      return;
    }
    if (entry.active) {
      startGifuctPlayback(entry, data);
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

export function useRenderableImage(
  source: string | null,
  onFrame?: (image: RenderableImage, frameIndex: number) => void,
  maxFrameRate = 60,
): RenderableImage | null {
  const animatedGif = isGifImageSource(source);
  const staticImage = useLoadedImage(animatedGif ? null : source);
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

    let canvasPublished = false;
    return acquireAnimatedImage(source, maxFrameRate, (canvas, frameIndex) => {
      if (!canvasPublished) {
        canvasPublished = true;
        setGifCanvas(canvas);
      }
      onFrameRef.current?.(canvas, frameIndex);
    });
  }, [animatedGif, maxFrameRate, source]);

  return animatedGif ? gifCanvas : staticImage;
}
