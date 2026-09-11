import { useEffect, useState } from "react";

import { ByteLruCache } from "@/helpers/assets/byteLruCache";
import { DECODED_IMAGE_BUDGET_BYTES } from "@/helpers/assets/memoryBudget";
import {
  DEFAULT_RENDER_MAX_EDGE,
  IMAGE_DERIVATIVE_EDGES,
  validateImageDimensions,
} from "@/helpers/assets/imagePipeline";
import {
  getLocalImageAssetBlob,
  isLocalAssetUri,
  localAssetMimeTypeFromUri,
} from "@/helpers/assets/localAssetRegistry";
import { useDocumentVisible } from "@/hooks/useDocumentVisible";

export const STATIC_IMAGE_CACHE_BUDGET_BYTES = DECODED_IMAGE_BUDGET_BYTES;

export type LoadedImage = HTMLImageElement | HTMLCanvasElement;

interface CachedImage {
  key: string;
  source: string;
  element: HTMLImageElement;
  image: LoadedImage | null;
  listeners: Set<(image: LoadedImage | null) => void>;
  references: number;
  decodedBytes: number;
  status: "loading" | "loaded" | "error";
  releaseTimer: number | null;
  objectUrl: string | null;
  disposed: boolean;
}

function isAnimatedSource(source: string): boolean {
  return (
    /^data:image\/gif(?:[;,])/i.test(source) ||
    localAssetMimeTypeFromUri(source)?.toLowerCase() === "image/gif"
  );
}

export function quantizeRenderEdge(edge: number): number {
  for (const candidate of IMAGE_DERIVATIVE_EDGES) {
    if (candidate >= edge) {
      return candidate;
    }
  }
  return DEFAULT_RENDER_MAX_EDGE;
}

function downscaleToRenderEdge(
  element: HTMLImageElement,
  maxEdge: number,
): LoadedImage {
  const width = element.naturalWidth || element.width;
  const height = element.naturalHeight || element.height;
  const longestEdge = Math.max(width, height);
  if (longestEdge <= maxEdge) {
    return element;
  }

  const scale = maxEdge / longestEdge;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    return element;
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(element, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export interface LoadedImageOptions {
  active?: boolean;
  desiredMaxEdge?: number;
  suspendWhenDocumentHidden?: boolean;
}

const imageCache = new ByteLruCache<CachedImage>(
  STATIC_IMAGE_CACHE_BUDGET_BYTES,
);

function cacheKey(source: string, desiredMaxEdge: number): string {
  return `${desiredMaxEdge}:${source}`;
}

function releaseDecodedElement(cached: CachedImage): void {
  cached.element.onload = null;
  cached.element.onerror = null;
  cached.element.src = "";
  if (cached.objectUrl) {
    URL.revokeObjectURL(cached.objectUrl);
    cached.objectUrl = null;
  }
}

function disposeCachedImage(cached: CachedImage): void {
  if (cached.disposed) {
    return;
  }
  cached.disposed = true;
  if (cached.releaseTimer !== null) {
    window.clearTimeout(cached.releaseTimer);
    cached.releaseTimer = null;
  }
  releaseDecodedElement(cached);
  cached.element.remove();
  cached.listeners.clear();
  if (cached.image instanceof HTMLCanvasElement) {
    cached.image.width = 0;
    cached.image.height = 0;
  }
  cached.image = null;
}

function cacheEntry(cached: CachedImage): void {
  imageCache.set(cached.key, {
    value: cached,
    bytes: cached.decodedBytes,
    pinned: cached.references > 0,
    dispose: disposeCachedImage,
  });
}

async function resolveSource(
  source: string,
  desiredMaxEdge: number,
): Promise<{ url: string; objectUrl: string | null }> {
  if (!isLocalAssetUri(source)) {
    return { url: source, objectUrl: null };
  }

  const blob = await getLocalImageAssetBlob(source, desiredMaxEdge);
  if (!blob) {
    throw new Error("O asset local da imagem não está disponível.");
  }
  const objectUrl = URL.createObjectURL(blob);
  return { url: objectUrl, objectUrl };
}

function createCachedImage(
  source: string,
  desiredMaxEdge: number,
): CachedImage {
  const key = cacheKey(source, desiredMaxEdge);
  const element = new Image();
  const cached: CachedImage = {
    key,
    source,
    element,
    image: null,
    listeners: new Set(),
    references: 0,
    decodedBytes: 0,
    status: "loading",
    releaseTimer: null,
    objectUrl: null,
    disposed: false,
  };
  cacheEntry(cached);

  element.onload = () => {
    if (cached.disposed) {
      return;
    }
    try {
      validateImageDimensions(
        element.naturalWidth || element.width,
        element.naturalHeight || element.height,
      );
      const renderable = isAnimatedSource(source)
        ? element
        : downscaleToRenderEdge(element, desiredMaxEdge);
      if (renderable !== element) {
        releaseDecodedElement(cached);
      }
      cached.image = renderable;
      cached.decodedBytes = renderable.width * renderable.height * 4;
      cached.status = "loaded";
      cacheEntry(cached);
      cached.listeners.forEach((listener) => listener(renderable));
    } catch (error) {
      cached.status = "error";
      cached.listeners.forEach((listener) => listener(null));
      console.warn("Image rejected after decoding.", error);
    }
  };
  element.onerror = () => {
    if (cached.disposed) {
      return;
    }
    cached.status = "error";
    cached.listeners.forEach((listener) => listener(null));
  };

  void resolveSource(source, desiredMaxEdge)
    .then(({ url, objectUrl }) => {
      if (cached.disposed) {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
        }
        return;
      }
      cached.objectUrl = objectUrl;
      element.decoding = "async";
      element.src = url;
    })
    .catch(() => {
      if (!cached.disposed) {
        cached.status = "error";
        cached.listeners.forEach((listener) => listener(null));
      }
    });
  return cached;
}

function acquireImage(
  source: string,
  desiredMaxEdge: number,
  listener: (image: LoadedImage | null) => void,
): () => void {
  const key = cacheKey(source, desiredMaxEdge);
  let cached = imageCache.get(key)?.value;
  if (!cached) {
    cached = createCachedImage(source, desiredMaxEdge);
  }

  if (cached.releaseTimer !== null) {
    window.clearTimeout(cached.releaseTimer);
    cached.releaseTimer = null;
  }
  cached.references += 1;
  imageCache.pin(key, true);
  cached.listeners.add(listener);
  listener(cached.status === "loaded" ? cached.image : null);

  return () => {
    if (cached.disposed) {
      return;
    }
    cached.listeners.delete(listener);
    cached.references = Math.max(0, cached.references - 1);
    if (cached.references > 0 || cached.releaseTimer !== null) {
      return;
    }

    cached.releaseTimer = window.setTimeout(() => {
      cached.releaseTimer = null;
      if (cached.references > 0 || cached.disposed) {
        return;
      }
      if (cached.status === "loaded") {
        imageCache.pin(key, false);
      } else {
        imageCache.delete(key);
      }
    }, 0);
  };
}

export function useLoadedImage(
  source: string | null,
  options: LoadedImageOptions = {},
): LoadedImage | null {
  const [loadedImage, setLoadedImage] = useState<LoadedImage | null>(null);
  const active = options.active ?? true;
  const desiredMaxEdge = quantizeRenderEdge(
    Math.max(1, Math.floor(options.desiredMaxEdge ?? DEFAULT_RENDER_MAX_EDGE)),
  );
  const documentVisible = useDocumentVisible(
    options.suspendWhenDocumentHidden ?? true,
  );

  useEffect(() => {
    setLoadedImage(null);
    if (!source || !active || !documentVisible) {
      return;
    }
    return acquireImage(source, desiredMaxEdge, setLoadedImage);
  }, [active, desiredMaxEdge, documentVisible, source]);

  return loadedImage;
}
