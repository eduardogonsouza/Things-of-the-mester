import { useEffect, useState } from "react";

interface CachedImage {
  image: HTMLImageElement;
  listeners: Set<(image: HTMLImageElement | null) => void>;
  references: number;
  status: "loading" | "loaded" | "error";
  releaseTimer: number | null;
}

const imageCache = new Map<string, CachedImage>();

function createCachedImage(source: string): CachedImage {
  const image = new Image();
  const cached: CachedImage = {
    image,
    listeners: new Set(),
    references: 0,
    status: "loading",
    releaseTimer: null,
  };

  image.onload = () => {
    cached.status = "loaded";
    cached.listeners.forEach((listener) => listener(image));
  };
  image.onerror = () => {
    cached.status = "error";
    cached.listeners.forEach((listener) => listener(null));
  };
  image.src = source;
  return cached;
}

function acquireImage(
  source: string,
  listener: (image: HTMLImageElement | null) => void,
): () => void {
  let cached = imageCache.get(source);
  if (!cached) {
    cached = createCachedImage(source);
    imageCache.set(source, cached);
  }

  if (cached.releaseTimer !== null) {
    window.clearTimeout(cached.releaseTimer);
    cached.releaseTimer = null;
  }
  cached.references += 1;
  cached.listeners.add(listener);
  listener(cached.status === "loaded" ? cached.image : null);

  return () => {
    cached.listeners.delete(listener);
    cached.references = Math.max(0, cached.references - 1);
    if (cached.references > 0 || cached.releaseTimer !== null) {
      return;
    }

    // React StrictMode desmonta e remonta os efeitos uma vez em desenvolvimento.
    // Adiar a liberação evita decodificar a mesma imagem novamente nesse ciclo.
    cached.releaseTimer = window.setTimeout(() => {
      cached.releaseTimer = null;
      if (cached.references > 0 || imageCache.get(source) !== cached) {
        return;
      }

      cached.image.onload = null;
      cached.image.onerror = null;
      cached.image.src = "";
      cached.image.remove();
      cached.listeners.clear();
      imageCache.delete(source);
    }, 0);
  };
}

export function useLoadedImage(source: string | null): HTMLImageElement | null {
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    setLoadedImage(null);

    if (!source) {
      return;
    }

    return acquireImage(source, setLoadedImage);
  }, [source]);

  return loadedImage;
}

