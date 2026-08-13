import { Texture } from "pixi.js";

export const TEXTURE_SIZE = 128;

export const TEXTURE_RADIUS = TEXTURE_SIZE / 2;

const STREAK_WIDTH_RATIO = 0.14;

export const STREAK_CORE_WIDTH = TEXTURE_SIZE * STREAK_WIDTH_RATIO;

export const BAT_UNIT = TEXTURE_SIZE / 4;

type Painter = (context: CanvasRenderingContext2D, size: number) => void;

const textureCache = new Map<string, Texture>();

function paintToTexture(key: string, paint: Painter): Texture {
  const cached = textureCache.get(key);
  if (cached) {
    return cached;
  }
  if (typeof globalThis.document === "undefined") {
    return Texture.WHITE;
  }
  const canvas = globalThis.document.createElement("canvas");
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext("2d");
  if (!context) {
    return Texture.WHITE;
  }
  paint(context, TEXTURE_SIZE);
  const texture = Texture.from(canvas);
  textureCache.set(key, texture);
  return texture;
}

function radialFade(
  context: CanvasRenderingContext2D,
  size: number,
  stops: [number, number][],
): void {
  const center = size / 2;
  const gradient = context.createRadialGradient(
    center,
    center,
    0,
    center,
    center,
    center,
  );
  for (const [offset, alpha] of stops) {
    gradient.addColorStop(offset, `rgba(255,255,255,${alpha})`);
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
}

export function discTexture(): Texture {
  return paintToTexture("disc", (context, size) => {
    radialFade(context, size, [
      [0, 1],
      [0.78, 1],
      [1, 0],
    ]);
  });
}

export function glowTexture(): Texture {
  return paintToTexture("glow", (context, size) => {
    radialFade(context, size, [
      [0, 1],
      [0.18, 0.72],
      [0.45, 0.22],
      [1, 0],
    ]);
  });
}

export function ringTexture(): Texture {
  return paintToTexture("ring", (context, size) => {
    const center = size / 2;
    context.strokeStyle = "rgba(255,255,255,1)";
    context.lineWidth = size * 0.07;
    context.beginPath();
    context.arc(center, center, center - context.lineWidth, 0, Math.PI * 2);
    context.stroke();
  });
}

export function streakTexture(): Texture {
  return paintToTexture("streak", (context, size) => {
    const center = size / 2;
    const width = size * STREAK_WIDTH_RATIO;
    const gradient = context.createLinearGradient(0, 0, 0, size);
    gradient.addColorStop(0, "rgba(255,255,255,0)");
    gradient.addColorStop(0.35, "rgba(255,255,255,1)");
    gradient.addColorStop(0.85, "rgba(255,255,255,1)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(center - width / 2, 0, width, size);
  });
}

export function crossTexture(): Texture {
  return paintToTexture("cross", (context, size) => {
    const center = size / 2;
    const thickness = size * 0.05;
    const gradient = context.createLinearGradient(0, 0, size, 0);
    gradient.addColorStop(0, "rgba(255,255,255,0)");
    gradient.addColorStop(0.5, "rgba(255,255,255,1)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, center - thickness / 2, size, thickness);
    context.save();
    context.translate(center, center);
    context.rotate(Math.PI / 2);
    context.translate(-center, -center);
    context.fillRect(0, center - thickness / 2, size, thickness);
    context.restore();
  });
}

export function leafTexture(): Texture {
  return paintToTexture("leaf", (context, size) => {
    const center = size / 2;
    context.fillStyle = "rgba(255,255,255,1)";
    context.beginPath();
    context.ellipse(center, center, center * 0.42, center, 0, 0, Math.PI * 2);
    context.fill();
  });
}

export function batTexture(): Texture {
  return paintToTexture("bat", (context, size) => {
    const center = size / 2;
    const unit = BAT_UNIT;
    context.fillStyle = "rgba(255,255,255,1)";
    context.beginPath();
    context.ellipse(center, center, unit * 0.35, unit * 0.7, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(center - unit * 0.15, center);
    context.lineTo(center - unit * 1.8, center - unit * 0.55);
    context.lineTo(center - unit * 0.95, center + unit * 0.55);
    context.lineTo(center, center + unit * 0.2);
    context.lineTo(center + unit * 0.95, center + unit * 0.55);
    context.lineTo(center + unit * 1.8, center - unit * 0.55);
    context.lineTo(center + unit * 0.15, center);
    context.closePath();
    context.fill();
  });
}

export function releaseEffectTextures(): void {
  for (const texture of textureCache.values()) {
    texture.destroy(true);
  }
  textureCache.clear();
}
