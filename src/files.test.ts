import { describe, expect, it } from "vitest";

import {
  MAX_IMAGE_FILE_SIZE,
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

  it("rejects files larger than 15 MB", () => {
    expect(() =>
      validateImageFile({
        size: MAX_IMAGE_FILE_SIZE + 1,
        type: "image/png",
      }),
    ).toThrow("no máximo 15 MB");
  });
});
