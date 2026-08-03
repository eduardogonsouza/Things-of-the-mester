import { useEffect, useState } from "react";

export function useLoadedImage(source: string | null): HTMLImageElement | null {
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    setLoadedImage(null);

    if (!source) {
      return;
    }

    let active = true;
    const image = new Image();

    image.onload = () => {
      if (active) {
        setLoadedImage(image);
      }
    };

    image.onerror = () => {
      if (active) {
        setLoadedImage(null);
      }
    };

    image.src = source;

    return () => {
      active = false;
      image.onload = null;
      image.onerror = null;
      image.src = "";
    };
  }, [source]);

  return loadedImage;
}

