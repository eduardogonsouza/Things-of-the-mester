import { describe, expect, it } from "vitest";

import {
  EFFECT_DEFAULTS,
  MAX_EFFECTS_PER_SCENE,
  MAX_TOKEN_IMAGE_VARIANTS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  clamp,
  createBlankScene,
  createInitialDocument,
  getTabletopStackEntries,
  normalizeImportedDocument,
  normalizeEffect,
  normalizeEffects,
  normalizeTabletopDocument,
  projectScene,
  snapValue,
  syncActiveScene,
  type SceneEffectType,
} from "./model";

describe("createInitialDocument", () => {
  it("creates an independent v2 tabletop with the expected defaults", () => {
    const first = createInitialDocument();
    const second = createInitialDocument();

    expect(first).toMatchObject({
      version: 2,
      title: "Nova mesa",
      world: { width: 1600, height: 1000 },
      background: {
        color: "#171b24",
        imageDataUrl: null,
        imageName: null,
        fit: "cover",
      },
      grid: {
        visible: true,
        snap: false,
        size: 50,
        color: "#ffffff",
        opacity: 0.18,
        metersPerCell: 1.5,
      },
      tokens: [],
      objects: [],
      fog: { baseHidden: false, strokes: [] },
      effects: [],
      tokenLibrary: [],
      objectLibrary: [],
    });
    expect(first.scenes).toHaveLength(1);
    expect(first.scenes[0].name).toBe("Cena 1");
    expect(first.activeSceneId).toBe(first.scenes[0].id);
    expect(Number.isFinite(Date.parse(first.updatedAt))).toBe(true);

    first.tokens.push({
      id: "token-one",
      name: "One",
      x: 10,
      y: 20,
      size: 50,
      rotation: 0,
      color: "#ffffff",
      imageDataUrl: null,
      variants: [],
      visible: true,
      locked: false,
      opacity: 1,
      mirrorX: false,
      mirrorY: false,
      frame: "circle",
      showLabel: true,
      libraryId: null,
    });
    expect(second.tokens).toHaveLength(0);
  });
});

describe("numeric helpers", () => {
  it("clamps values and tolerates reversed limits", () => {
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(4, 0, 10)).toBe(4);
    expect(clamp(50, 0, 10)).toBe(10);
    expect(clamp(4, 10, 0)).toBe(4);
  });

  it("snaps to the nearest grid increment when enabled", () => {
    expect(snapValue(74, 50)).toBe(50);
    expect(snapValue(76, 50)).toBe(100);
    expect(snapValue(76, 50, false)).toBe(76);
    expect(snapValue(76, 0)).toBe(76);
  });
});

describe("tabletop stack", () => {
  it("mixes tokens and objects by their shared visual order", () => {
    const document = normalizeImportedDocument({
      objectLibrary: [{ id: "prop", name: "Prop" }],
      tokens: [
        { id: "middle-token", stackOrder: 1 },
        { id: "front-token", stackOrder: 3 },
      ],
      objects: [
        {
          id: "back-object",
          libraryId: "prop",
          layer: "below-tokens",
          stackOrder: 0,
        },
        {
          id: "middle-object",
          libraryId: "prop",
          layer: "above-tokens",
          stackOrder: 2,
        },
      ],
    });

    expect(
      getTabletopStackEntries(document).map(
        (entry) => `${entry.kind}:${entry.entity.id}`,
      ),
    ).toEqual([
      "object:back-object",
      "token:middle-token",
      "object:middle-object",
      "token:front-token",
    ]);
  });
});

describe("scene effects", () => {
  it("provides valid defaults for all sixteen effect types", () => {
    const types = [
      "fire",
      "rain",
      "snow",
      "smoke",
      "sparkle",
      "light",
      "embers",
      "fireflies",
      "dust",
      "leaves",
      "bubbles",
      "lightning",
      "aurora",
      "portal",
      "ripple",
      "bats",
    ] satisfies SceneEffectType[];

    expect(Object.keys(EFFECT_DEFAULTS)).toEqual(types);
    for (const type of types) {
      expect(normalizeEffect({ type })).toMatchObject(EFFECT_DEFAULTS[type]);
    }
  });

  it("normalizes valid effects and applies per-type defaults", () => {
    expect(
      normalizeEffect({
        id: "  torch  ",
        type: "fire",
        enabled: false,
        intensity: 4,
        opacity: -2,
        color: "#AABBCC",
        position: { x: -10, y: 4_000 },
        radius: 9_000,
      }),
    ).toEqual({
      id: "torch",
      type: "fire",
      enabled: false,
      intensity: 1,
      opacity: 0,
      color: "#aabbcc",
      position: { x: 0, y: WORLD_HEIGHT },
      radius: WORLD_WIDTH,
    });

    expect(normalizeEffect({ type: "rain" })).toMatchObject({
      type: "rain",
      enabled: true,
      intensity: 0.5,
      opacity: 0.5,
      color: "#a8c8e8",
      position: null,
      radius: 0,
    });
    expect(normalizeEffect({ type: "unknown" })).toBeNull();
  });

  it("filters malformed effects, makes ids unique and enforces the limit", () => {
    const input = Array.from({ length: MAX_EFFECTS_PER_SCENE + 5 }, (_, index) =>
      index === 1
        ? null
        : { id: "weather", type: index % 2 === 0 ? "snow" : "rain" },
    );
    const effects = normalizeEffects(input);

    expect(effects).toHaveLength(MAX_EFFECTS_PER_SCENE - 1);
    expect(new Set(effects.map((effect) => effect.id)).size).toBe(effects.length);
  });

  it("keeps effects isolated while scenes are projected and synchronized", () => {
    const initial = createInitialDocument();
    const second = createBlankScene("Templo");
    const effect = normalizeEffect({ id: "aura", type: "sparkle" });
    if (!effect) {
      throw new Error("Expected effect fixture to normalize");
    }

    const withEffect = {
      ...initial,
      effects: [effect],
      scenes: [...initial.scenes, second],
    };
    const synchronized = syncActiveScene(withEffect);
    expect(synchronized.scenes[0].effects).toEqual([effect]);
    expect(synchronized.scenes[0].effects).not.toBe(synchronized.effects);

    const projected = projectScene(synchronized, second.id);
    expect(projected.effects).toEqual([]);
  });
});

describe("normalizeImportedDocument", () => {
  it("falls back safely for a completely invalid import", () => {
    const document = normalizeImportedDocument("not a document");

    expect(document.version).toBe(2);
    expect(document.world).toEqual({ width: WORLD_WIDTH, height: WORLD_HEIGHT });
    expect(document.tokens).toEqual([]);
    expect(document.fog.strokes).toEqual([]);
    expect(Number.isFinite(Date.parse(document.updatedAt))).toBe(true);
  });

  it("keeps valid data while normalizing unsafe or malformed fields", () => {
    const document = normalizeImportedDocument({
      version: 99,
      title: "  Floresta Sombria  ",
      world: { width: 1, height: 1 },
      background: {
        color: "javascript:alert(1)",
        imageDataUrl: "https://example.com/not-embedded.png",
        imageName: "map.png",
        fit: "tile",
      },
      grid: {
        visible: false,
        snap: "yes",
        size: -20,
        color: "#ABCDEF",
        opacity: 9,
        metersPerCell: 0,
      },
      tokens: [
        {
          id: "enemy",
          name: "  Inimigo  ",
          x: -100,
          y: 9000,
          size: Number.POSITIVE_INFINITY,
          rotation: -90,
          color: "#FF0044",
          imageDataUrl: "not-an-image",
          visible: false,
          locked: true,
          opacity: -20,
          mirrorX: "yes",
          mirrorY: null,
          frame: "hexagon",
          showLabel: 1,
        },
        null,
      ],
      fog: {
        baseHidden: true,
        strokes: [
          {
            id: "stroke",
            mode: "hide",
            shape: "triangle",
            size: 9_000,
            points: [
              { x: -1, y: -1 },
              { x: WORLD_WIDTH + 1, y: WORLD_HEIGHT + 1 },
              { x: "bad", y: 20 },
            ],
          },
          { id: "bad", mode: "erase", points: [] },
        ],
      },
      updatedAt: "not-a-date",
    });

    expect(document).toMatchObject({
      version: 2,
      title: "Floresta Sombria",
      world: { width: 1600, height: 1000 },
      background: {
        color: "#171b24",
        imageDataUrl: null,
        imageName: null,
        fit: "cover",
      },
      grid: {
        visible: false,
        snap: false,
        size: 8,
        color: "#abcdef",
        opacity: 1,
        metersPerCell: 0.1,
      },
      tokens: [
        {
          id: "enemy",
          name: "Inimigo",
          x: 0,
          y: 1000,
          size: 80,
          rotation: 270,
          color: "#ff0044",
          imageDataUrl: null,
          visible: false,
          locked: true,
          opacity: 0.1,
          mirrorX: false,
          mirrorY: false,
          frame: "circle",
          showLabel: false,
        },
      ],
      fog: {
        baseHidden: true,
        strokes: [
          {
            id: "stroke",
            mode: "hide",
            shape: "brush",
            size: 800,
            points: [
              { x: 0, y: 0 },
              { x: 1600, y: 1000 },
            ],
          },
        ],
      },
    });
  });

  it("imports legacy tokens without advanced editing fields", () => {
    const document = normalizeImportedDocument({
      version: 1,
      tokens: [
        {
          id: "legacy-token",
          name: "Token antigo",
          x: 320,
          y: 240,
          size: 64,
          rotation: 15,
          color: "#123456",
          imageDataUrl: null,
          visible: true,
          locked: false,
        },
      ],
    });

    expect(document.tokens[0]).toMatchObject({
      id: "legacy-token",
      opacity: 1,
      mirrorX: false,
      mirrorY: false,
      frame: "circle",
      showLabel: false,
      libraryId: null,
    });
    expect(document.scenes).toHaveLength(1);
    expect(document.scenes[0].name).toBe("Cena 1");
    expect(document.activeSceneId).toBe(document.scenes[0].id);
    expect(document.scenes[0].tokens[0].id).toBe("legacy-token");
    expect(document.grid.metersPerCell).toBe(1.5);
  });

  it("counts an isolated main image as the first token variant", () => {
    const mainImage = "data:image/png;base64,MAIN";
    const document = normalizeImportedDocument({
      tokens: [{ id: "token", imageDataUrl: mainImage }],
      tokenLibrary: [{ id: "library-token", imageDataUrl: mainImage }],
    });

    expect(document.tokens[0].imageDataUrl).toBe(mainImage);
    expect(document.tokens[0].variants).toEqual([mainImage]);
    expect(document.tokenLibrary[0].imageDataUrl).toBe(mainImage);
    expect(document.tokenLibrary[0].variants).toEqual([mainImage]);
  });

  it("prepends a legacy main image that is absent from its variants", () => {
    const mainImage = "data:image/png;base64,MAIN";
    const firstExtra = "data:image/png;base64,FIRST";
    const secondExtra = "data:image/png;base64,SECOND";
    const document = normalizeImportedDocument({
      tokens: [
        {
          id: "token",
          imageDataUrl: mainImage,
          variants: [firstExtra, secondExtra],
        },
      ],
      tokenLibrary: [
        {
          id: "library-token",
          imageDataUrl: mainImage,
          variants: [firstExtra, secondExtra],
        },
      ],
    });
    const expected = [mainImage, firstExtra, secondExtra];

    expect(document.tokens[0].variants).toEqual(expected);
    expect(document.tokenLibrary[0].variants).toEqual(expected);
  });

  it("preserves variant order when the current image is already present", () => {
    const firstImage = "data:image/png;base64,FIRST";
    const currentImage = "data:image/png;base64,CURRENT";
    const lastImage = "data:image/png;base64,LAST";
    const variants = [firstImage, currentImage, lastImage];
    const document = normalizeImportedDocument({
      tokens: [{ id: "token", imageDataUrl: currentImage, variants }],
      tokenLibrary: [
        { id: "library-token", imageDataUrl: currentImage, variants },
      ],
    });

    expect(document.tokens[0].variants).toEqual(variants);
    expect(document.tokenLibrary[0].variants).toEqual(variants);
  });

  it("limits normalized token variants while retaining the main image", () => {
    const mainImage = "data:image/png;base64,MAIN";
    const extras = Array.from(
      { length: MAX_TOKEN_IMAGE_VARIANTS + 2 },
      (_, index) => `data:image/png;base64,EXTRA${index}`,
    );
    const document = normalizeImportedDocument({
      tokens: [{ id: "token", imageDataUrl: mainImage, variants: extras }],
      tokenLibrary: [
        { id: "library-token", imageDataUrl: mainImage, variants: extras },
      ],
    });
    const expected = [
      mainImage,
      ...extras.slice(0, MAX_TOKEN_IMAGE_VARIANTS - 1),
    ];

    expect(document.tokens[0].variants).toEqual(expected);
    expect(document.tokenLibrary[0].variants).toEqual(expected);
    expect(expected).toHaveLength(MAX_TOKEN_IMAGE_VARIANTS);
  });

  it("filters invalid and duplicate token variant data URLs", () => {
    const firstImage = "data:image/png;base64,FIRST";
    const currentImage = "data:image/webp;base64,CURRENT";
    const lastImage = "data:image/gif;base64,LAST";
    const variants = [
      "not-an-image",
      firstImage,
      firstImage,
      `  ${currentImage}  `,
      null,
      "https://example.com/token.png",
      lastImage,
    ];
    const document = normalizeImportedDocument({
      tokens: [{ id: "token", imageDataUrl: currentImage, variants }],
      tokenLibrary: [
        { id: "library-token", imageDataUrl: currentImage, variants },
      ],
    });
    const expected = [firstImage, currentImage, lastImage];

    expect(document.tokens[0].variants).toEqual(expected);
    expect(document.tokenLibrary[0].variants).toEqual(expected);
  });

  it("retains valid advanced token settings and clamps opacity", () => {
    const document = normalizeImportedDocument({
      tokens: [
        {
          id: "advanced-token",
          opacity: 5,
          mirrorX: true,
          mirrorY: true,
          frame: "square",
          showLabel: false,
        },
      ],
    });

    expect(document.tokens[0]).toMatchObject({
      opacity: 1,
      mirrorX: true,
      mirrorY: true,
      frame: "square",
      showLabel: false,
    });
  });

  it("imports legacy fog strokes without a shape as brush strokes", () => {
    const document = normalizeImportedDocument({
      fog: {
        strokes: [
          {
            id: "legacy-fog",
            mode: "hide",
            points: [{ x: 100, y: 200 }],
            size: 75,
          },
        ],
      },
    });

    expect(document.fog.strokes).toEqual([
      {
        id: "legacy-fog",
        mode: "hide",
        shape: "brush",
        points: [{ x: 100, y: 200 }],
        size: 75,
      },
    ]);
  });

  it("keeps valid rectangle and ellipse fog shapes with two points", () => {
    const document = normalizeImportedDocument({
      fog: {
        strokes: [
          {
            id: "rectangle",
            mode: "hide",
            shape: "rectangle",
            points: [
              { x: 20, y: 30 },
              { x: 300, y: 400 },
            ],
            size: 40,
          },
          {
            id: "ellipse",
            mode: "reveal",
            shape: "ellipse",
            points: [
              { x: 50, y: 60 },
              { x: 500, y: 600 },
            ],
            size: 60,
          },
        ],
      },
    });

    expect(document.fog.strokes.map(({ id, shape }) => ({ id, shape }))).toEqual(
      [
        { id: "rectangle", shape: "rectangle" },
        { id: "ellipse", shape: "ellipse" },
      ],
    );
  });

  it("normalizes invalid shapes to brush and removes incomplete geometry", () => {
    const document = normalizeImportedDocument({
      fog: {
        strokes: [
          {
            id: "invalid-shape",
            mode: "hide",
            shape: "polygon",
            points: [{ x: 10, y: 10 }],
            size: 30,
          },
          {
            id: "incomplete-rectangle",
            mode: "hide",
            shape: "rectangle",
            points: [{ x: 20, y: 20 }],
            size: 30,
          },
          {
            id: "incomplete-ellipse",
            mode: "reveal",
            shape: "ellipse",
            points: [{ x: 30, y: 30 }, { x: "bad", y: 40 }],
            size: 30,
          },
        ],
      },
    });

    expect(document.fog.strokes).toHaveLength(1);
    expect(document.fog.strokes[0]).toMatchObject({
      id: "invalid-shape",
      shape: "brush",
      points: [{ x: 10, y: 10 }],
    });
  });

  it("normalizes scenes and the token library, then projects the active scene", () => {
    const document = normalizeTabletopDocument({
      version: 1,
      background: { color: "#000000" },
      activeSceneId: "forest",
      tokenLibrary: [
        {
          id: "wolf",
          name: "  Lobo  ",
          imageDataUrl: "data:image/png;base64,AAAA",
          color: "#AABBCC",
          frame: "square",
          opacity: 0,
          defaultSize: 5_000,
          rotation: -90,
          mirrorX: true,
          mirrorY: false,
          showLabel: false,
        },
        null,
      ],
      scenes: [
        {
          id: "forest",
          name: "  Floresta  ",
          background: { color: "#123456", fit: "contain" },
          grid: {
            visible: true,
            snap: false,
            size: 80,
            color: "#654321",
            opacity: 0.4,
            metersPerCell: 2.5,
          },
          tokens: [
            {
              id: "wolf-instance",
              name: "Lobo",
              libraryId: "wolf",
              x: 200,
              y: 300,
            },
            {
              id: "missing-instance",
              libraryId: "missing-library-item",
            },
          ],
          fog: { baseHidden: true, strokes: [] },
        },
      ],
    });

    expect(document.activeSceneId).toBe("forest");
    expect(document.background.color).toBe("#123456");
    expect(document.grid.metersPerCell).toBe(2.5);
    expect(document.tokens.map((token) => token.libraryId)).toEqual([
      "wolf",
      null,
    ]);
    expect(document.tokenLibrary).toEqual([
      {
        id: "wolf",
        name: "Lobo",
        imageDataUrl: "data:image/png;base64,AAAA",
        variants: ["data:image/png;base64,AAAA"],
        color: "#aabbcc",
        frame: "square",
        opacity: 0.1,
        defaultSize: 600,
        rotation: 270,
        mirrorX: true,
        mirrorY: false,
        showLabel: false,
      },
    ]);
  });

  it("migrates v1 data and normalizes reusable scene objects", () => {
    const document = normalizeImportedDocument({
      version: 1,
      activeSceneId: "room",
      objectLibrary: [
        {
          id: "door",
          name: "  Porta  ",
          imageDataUrl: "data:image/webp;base64,AAAA",
          defaultWidth: 5_000,
          defaultHeight: 1,
          defaultLayer: "invalid",
          lockAspectRatio: false,
        },
      ],
      scenes: [
        {
          id: "room",
          name: "Sala",
          objects: [
            {
              id: "door-instance",
              libraryId: "door",
              name: "Porta norte",
              x: -20,
              y: 2_000,
              width: 5_000,
              height: -1,
              rotation: -45,
              opacity: 0,
              mirrorX: true,
              layer: "above-tokens",
            },
            {
              id: "orphan",
              libraryId: "missing",
            },
          ],
        },
      ],
    });

    expect(document.version).toBe(2);
    expect(document.objectLibrary).toEqual([
      {
        id: "door",
        name: "Porta",
        imageDataUrl: "data:image/webp;base64,AAAA",
        defaultWidth: 1_600,
        defaultHeight: 12,
        defaultLayer: "below-tokens",
        lockAspectRatio: false,
      },
    ]);
    expect(document.objects).toEqual([
      {
        id: "door-instance",
        libraryId: "door",
        name: "Porta norte",
        x: 0,
        y: 1_000,
        width: 1_600,
        height: 12,
        rotation: 315,
        visible: true,
        locked: false,
        opacity: 0.1,
        mirrorX: true,
        mirrorY: false,
        lockAspectRatio: true,
        layer: "above-tokens",
        stackOrder: 1_000,
      },
    ]);
    expect(document.scenes[0].objects).toEqual(document.objects);
  });

  it("falls back to the first normalized scene when the active id is invalid", () => {
    const document = normalizeTabletopDocument({
      activeSceneId: "missing",
      scenes: [
        { id: "first", name: "Primeira" },
        { id: "second", name: "Segunda" },
      ],
    });

    expect(document.activeSceneId).toBe("first");
    expect(document.scenes.map((scene) => scene.name)).toEqual([
      "Primeira",
      "Segunda",
    ]);
  });
});

describe("scene helpers", () => {
  it("creates independent blank scenes with metric grid defaults", () => {
    const first = createBlankScene("Sala");
    const second = createBlankScene();

    expect(first.name).toBe("Sala");
    expect(first.grid.metersPerCell).toBe(1.5);
    expect(first.id).not.toBe(second.id);
    first.tokens.push({
      id: "token",
      name: "Token",
      x: 0,
      y: 0,
      size: 80,
      rotation: 0,
      color: "#ffffff",
      imageDataUrl: null,
      variants: [],
      visible: true,
      locked: false,
      opacity: 1,
      mirrorX: false,
      mirrorY: false,
      frame: "circle",
      showLabel: true,
      libraryId: null,
    });
    expect(second.tokens).toHaveLength(0);
  });

  it("synchronizes the current projection before changing scenes", () => {
    const initial = createInitialDocument();
    const firstId = initial.activeSceneId;
    const second = createBlankScene("Caverna");
    const edited = {
      ...initial,
      background: { ...initial.background, color: "#112233" },
      grid: { ...initial.grid, metersPerCell: 3 },
      scenes: [...initial.scenes, second],
    };

    const synchronized = syncActiveScene(edited);
    expect(synchronized.scenes[0].background.color).toBe("#112233");
    expect(synchronized.scenes[0].grid.metersPerCell).toBe(3);

    const projected = projectScene(edited, second.id);
    expect(projected.activeSceneId).toBe(second.id);
    expect(projected.background.color).toBe(second.background.color);
    expect(projected.scenes.find((scene) => scene.id === firstId)).toMatchObject({
      background: { color: "#112233" },
      grid: { metersPerCell: 3 },
    });
  });
});
