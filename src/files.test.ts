import { describe, expect, it } from "vitest";

import {
  isGifImageSource,
  MAX_IMAGE_FILE_SIZE,
  MAX_IMAGE_FILE_SIZE_MB,
  safeFileName,
  validateImageFile,
} from "./files";

describe("safeFileName", () => {
  it("normalizes accents, spaces and unsafe characters", () => {
    expect(safeFileName('  Mesa: sessão / "final"  ')).toBe(
      "Mesa-sessao-final",
    );
  });

  it("removes path traversal and trailing dots", () => {
    expect(safeFileName("../minha mesa.json...")).toBe("minha-mesa.json");
  });

  it("uses a fallback for an empty result", () => {
    expect(safeFileName(" ... <> ")).toBe("tabletop");
  });

  it("protects Windows reserved names", () => {
    expect(safeFileName("CON.json")).toBe("_CON.json");
  });
});

describe("validateImageFile", () => {
  it.each(["image/png", "image/jpeg", "image/webp", "image/gif"])(
    "accepts %s",
    (type) => {
      expect(() => validateImageFile({ size: 1, type })).not.toThrow();
    },
  );

  it("rejects unsupported formats", () => {
    expect(() =>
      validateImageFile({ size: 1, type: "image/svg+xml" }),
    ).toThrow("PNG, JPEG, WebP ou GIF");
  });

  it("rejects empty files", () => {
    expect(() => validateImageFile({ size: 0, type: "image/png" })).toThrow(
      "vazio ou é inválido",
    );
  });

  it("accepts image files up to 50 MB", () => {
    expect(MAX_IMAGE_FILE_SIZE_MB).toBe(50);
    expect(() =>
      validateImageFile({
        size: MAX_IMAGE_FILE_SIZE,
        type: "image/gif",
      }),
    ).not.toThrow();
  });

  it("rejects files larger than 50 MB", () => {
    expect(() =>
      validateImageFile({
        size: MAX_IMAGE_FILE_SIZE + 1,
        type: "image/png",
      }),
    ).toThrow("no máximo 50 MB");
  });
});

describe("isGifImageSource", () => {
  it("recognizes GIF data URLs regardless of casing or metadata", () => {
    expect(isGifImageSource("data:image/gif;base64,R0lGODlh")).toBe(true);
    expect(isGifImageSource("DATA:IMAGE/GIF;charset=utf-8;base64,R0lGODlh")).toBe(
      true,
    );
  });

  it("does not classify other images or missing values as GIF", () => {
    expect(isGifImageSource("data:image/png;base64,iVBORw0KGgo=")).toBe(false);
    expect(isGifImageSource(null)).toBe(false);
  });
});
