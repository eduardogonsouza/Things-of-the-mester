import { useEffect, useState } from "react";

import { ByteLruCache } from "./assets/byteLruCache";
import { validateImageDimensions } from "./assets/imagePipeline";
import {
  getLocalImageAssetBlob,
  isLocalAssetUri,
} from "./assets/localAssetRegistry";
import { useDocumentVisible } from "./assets/useDocumentVisible";

export const STATIC_IMAGE_CACHE_BUDGET_BYTES = 192 * 1024 * 1024;

interface CachedImage {
  key: string;
  source: string;
  image: HTMLImageElement;
  listeners: Set<(image: HTMLImageElement | null) => void>;
  references: number;
  decodedBytes: number;
  status: "loading" | "loaded" | "error";
  releaseTimer: number | null;
  objectUrl: string | null;
  disposed: boolean;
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

function disposeCachedImage(cached: CachedImage): void {
  if (cached.disposed) {
    return;
  }
  cached.disposed = true;
  if (cached.releaseTimer !== null) {
    window.clearTimeout(cached.releaseTimer);
    cached.releaseTimer = null;
  }
  cached.image.onload = null;
  cached.image.onerror = null;
  cached.image.src = "";
  cached.image.remove();
  cached.listeners.clear();
  if (cached.objectUrl) {
    URL.revokeObjectURL(cached.objectUrl);
    cached.objectUrl = null;
  }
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
  const image = new Image();
  const cached: CachedImage = {
    key,
    source,
    image,
    listeners: new Set(),
    references: 0,
    decodedBytes: 0,
    status: "loading",
    releaseTimer: null,
    objectUrl: null,
    disposed: false,
  };
  cacheEntry(cached);

  image.onload = () => {
    if (cached.disposed) {
      return;
    }
    try {
      const metadata = validateImageDimensions(
        image.naturalWidth || image.width,
        image.naturalHeight || image.height,
      );
      cached.decodedBytes = metadata.decodedBytes;
      cached.status = "loaded";
      cacheEntry(cached);
      cached.listeners.forEach((listener) => listener(image));
    } catch (error) {
      cached.status = "error";
      cached.listeners.forEach((listener) => listener(null));
      console.warn("Image rejected after decoding.", error);
    }
  };
  image.onerror = () => {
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
      image.decoding = "async";
      image.src = url;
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
  listener: (image: HTMLImageElement | null) => void,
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
): HTMLImageElement | null {
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const active = options.active ?? true;
  const desiredMaxEdge = Math.max(
    1,
    Math.floor(options.desiredMaxEdge ?? 4_096),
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

export function getLoadedImageCacheStats(): {
  entries: number;
  decodedBytes: number;
  budgetBytes: number;
} {
  return {
    entries: imageCache.size,
    decodedBytes: imageCache.bytes,
    budgetBytes: imageCache.maxBytes,
  };
}

export function clearLoadedImageCache(): void {
  imageCache.clear(false);
}
