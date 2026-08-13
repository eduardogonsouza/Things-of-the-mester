import { Container, Sprite, type Texture } from "pixi.js";

import { TEXTURE_RADIUS } from "./effectTextures";

export function createSpriteField(
  parent: Container,
  texture: Texture,
  count: number,
  tint: string,
): Sprite[] {
  const sprites: Sprite[] = [];
  for (let index = 0; index < count; index += 1) {
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5);
    sprite.tint = tint;
    parent.addChild(sprite);
    sprites.push(sprite);
  }
  return sprites;
}

export function scaleToRadius(radius: number): number {
  return radius / TEXTURE_RADIUS;
}

export function applyDensity(sprites: Sprite[], density: number): number {
  const active = Math.max(
    0,
    Math.min(sprites.length, Math.round(sprites.length * density)),
  );
  for (let index = 0; index < sprites.length; index += 1) {
    sprites[index].visible = index < active;
  }
  return active;
}

export function densityLimit(count: number, density: number): number {
  return Math.max(0, Math.min(count, Math.round(count * density)));
}
