import { spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { chromium, firefox } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = 4176;
const url = `http://127.0.0.1:${port}`;
const noViewportCache = process.argv.includes("--no-viewport-cache");
const guestUrl = `${url}/guest${
  noViewportCache ? "?viewportCache=0" : ""
}`;
const viteEntry = join(root, "node_modules", "vite", "bin", "vite.js");

const args = process.argv.slice(2);
const headed = args.includes("--headed");
const skipBuild = args.includes("--skip-build");
const extended = args.includes("--extended");
const minimalPersistence = args.includes("--minimal-persistence");
const jsonArg = args.find((arg) => arg.startsWith("--json="));
const cpuProfileArg = args.find((arg) => arg.startsWith("--cpu-profile="));
const fixtureArg = args.find((arg) => arg.startsWith("--fixture="));
const onlyFixture = fixtureArg ? fixtureArg.split("=")[1] : null;
const gestureArg = args.find((arg) => arg.startsWith("--gesture="));
const onlyGesture = gestureArg ? gestureArg.split("=")[1] : null;
const dprArg = args.find((arg) => arg.startsWith("--dpr="));
const deviceScaleFactors = (dprArg ? dprArg.split("=")[1].split(",") : ["1"])
  .map(Number)
  .filter((value) => Number.isFinite(value) && value >= 1 && value <= 3);

if (deviceScaleFactors.length === 0) {
  throw new Error("--dpr deve conter valores entre 1 e 3 (ex.: --dpr=1,2,3). ");
}

const browserArg = args.find((arg) => arg.startsWith("--browser="));
const browserName = browserArg
  ? browserArg.split("=")[1].toLowerCase()
  : "chrome";
if (!["chrome", "edge", "firefox"].includes(browserName)) {
  throw new Error("--browser deve ser chrome, edge ou firefox.");
}

const chromeCandidates = [
  process.env.PLAYWRIGHT_CHROME_PATH,
  process.env.PROGRAMFILES &&
    join(
      process.env.PROGRAMFILES,
      "Google",
      "Chrome",
      "Application",
      "chrome.exe",
    ),
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const edgeCandidates = [
  process.env.PLAYWRIGHT_EDGE_PATH,
  process.env.PROGRAMFILES &&
    join(
      process.env.PROGRAMFILES,
      "Microsoft",
      "Edge",
      "Application",
      "msedge.exe",
    ),
  process.env["PROGRAMFILES(X86)"] &&
    join(
      process.env["PROGRAMFILES(X86)"],
      "Microsoft",
      "Edge",
      "Application",
      "msedge.exe",
    ),
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/microsoft-edge",
].filter(Boolean);
const firefoxCandidates = [
  process.env.PLAYWRIGHT_FIREFOX_PATH,
  process.env.PROGRAMFILES &&
    join(process.env.PROGRAMFILES, "Mozilla Firefox", "firefox.exe"),
  process.env["PROGRAMFILES(X86)"] &&
    join(process.env["PROGRAMFILES(X86)"], "Mozilla Firefox", "firefox.exe"),
  "/Applications/Firefox.app/Contents/MacOS/firefox",
  "/usr/bin/firefox",
].filter(Boolean);
const browserCandidates =
  browserName === "firefox"
    ? firefoxCandidates
    : browserName === "edge"
      ? edgeCandidates
      : [...chromeCandidates, ...edgeCandidates];
const executablePath = browserCandidates.find((candidate) =>
  existsSync(candidate),
);

if (!executablePath) {
  throw new Error(
    `${browserName} não encontrado. Defina PLAYWRIGHT_${browserName.toUpperCase()}_PATH para rodar o benchmark.`,
  );
}

const browserType = browserName === "firefox" ? firefox : chromium;
const resolvedBrowserName =
  browserName === "chrome" && /msedge/i.test(executablePath)
    ? "edge"
    : browserName;

const TARGETS = {
  inputToPaintP95Ms: 25,
  inputToPaintP99Ms: 50,
  maxLongTaskMs: 50,
  entitiesLayerDrawRatioDuringDrag: 0.15,
  maxCanvasAllocationsPerWheelBurst: 40,
  maxFirstCommitLongTaskMs: 200,
  maxSceneWritesPerTwentyDrags: 3,
};

const ANIMATED_GIF_DATA_URL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH/C05FVFNDQVBFMi4wAwEAAAAh+QQACgAAACwAAAAAAQABAAACAkQBACH5BAAKAAAALAAAAAABAAEAAAICTAEAOw==";

const rasterFixtureCache = new Map();
let crcTable;

function crc32(buffer) {
  if (!crcTable) {
    crcTable = Array.from({ length: 256 }, (_, index) => {
      let value = index;
      for (let bit = 0; bit < 8; bit += 1) {
        value = (value & 1) !== 0 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
      }
      return value >>> 0;
    });
  }

  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.allocUnsafe(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.allocUnsafe(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function rasterDataUrl(width, height) {
  const key = `${width}x${height}`;
  const cached = rasterFixtureCache.get(key);
  if (cached) return cached;

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 1;
  header[9] = 0;
  const rowBytes = Math.ceil(width / 8);
  const raw = Buffer.alloc((rowBytes + 1) * height);
  const compressed = deflateSync(raw, { level: 9 });
  const png = Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    pngChunk("IHDR", header),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  const dataUrl = `data:image/png;base64,${png.toString("base64")}`;
  rasterFixtureCache.set(key, dataUrl);
  return dataUrl;
}

function noiseDataUrl(width, height, seed) {
  const key = `noise-${width}x${height}-${seed}`;
  const cached = rasterFixtureCache.get(key);
  if (cached) return cached;

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  let state = (seed + 1) >>> 0;
  for (let row = 0; row < height; row += 1) {
    const offset = row * (width * 3 + 1) + 1;
    for (let byte = 0; byte < width * 3; byte += 1) {
      state = (state * 1664525 + 1013904223) >>> 0;
      raw[offset + byte] = state >>> 24;
    }
  }
  const png = Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw, { level: 1 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  const dataUrl = `data:image/png;base64,${png.toString("base64")}`;
  rasterFixtureCache.set(key, dataUrl);
  return dataUrl;
}

function withHeavyImageTokens(document, count, dimension) {
  const seeded = withTokens(document, count);
  const tokens = seeded.tokens.map((token, index) => ({
    ...token,
    imageDataUrl: noiseDataUrl(dimension, dimension, index),
    frame: "none",
  }));
  return withProjection(seeded, { tokens });
}

const fixtures = [
  {
    name: "baseline-single-token",
    description: "1 token estático — baseline do drag",
    apply: (document) => withTokens(document, 1),
  },
  {
    name: "dense-tokens-200",
    description: "200 tokens — escala média de entidades",
    apply: (document) => withTokens(document, 200),
  },
  {
    name: "dense-tokens-1000",
    description: "1.000 tokens — limite do modelo",
    apply: (document) => withTokens(document, 1_000),
  },
  {
    name: "dense-objects-500",
    description: "500 objetos",
    apply: (document) => withObjects(withTokens(document, 1), 500),
  },
  {
    name: "fog-2000-strokes",
    description: "2.000 traços de névoa — custo vetorial",
    apply: (document) => withFog(withTokens(document, 1), 2_000),
  },
  {
    name: "many-scenes-50",
    description: "50 cenas — custo de clone/histórico no commit",
    apply: (document) => withScenes(withTokens(document, 20), 50),
  },
  {
    name: "many-scenes-200",
    description: "200 cenas — limite do modelo",
    apply: (document) => withScenes(withTokens(document, 20), 200),
  },
  {
    name: "image-tokens-100",
    description: "100 tokens com imagens raster 2K distintas — custo de decode/redesenho",
    apply: (document) => withImageTokens(document, 100, 2_048),
  },
  {
    name: "heavy-image-tokens-30",
    description:
      "30 tokens com PNGs incompressíveis de 512px — custo real de gravação",
    apply: (document) => withHeavyImageTokens(document, 30, 512),
  },
  {
    name: "gif-1",
    description: "1 GIF animado",
    extended: true,
    gestures: ["drag-selected-token", "wheel-burst"],
    apply: (document) => withGifTokens(document, 1),
  },
  {
    name: "gif-20",
    description: "20 GIFs animados compartilhando decoder",
    extended: true,
    gestures: ["drag-selected-token", "wheel-burst"],
    apply: (document) => withGifTokens(document, 20),
  },
  {
    name: "map-4k",
    description: "Mapa raster 4K",
    extended: true,
    gestures: ["wheel-burst"],
    apply: (document) => withRasterBackground(withTokens(document, 1), 4_096),
  },
  {
    name: "map-8k",
    description: "Mapa raster 8K",
    extended: true,
    gestures: ["wheel-burst"],
    apply: (document) => withRasterBackground(withTokens(document, 1), 8_192),
  },
  {
    name: "monitor-player",
    description: "Baseline para segunda renderização local/Player",
    extended: true,
    gestures: [
      "drag-monitor-open",
      "drag-monitor-minimized",
      "drag-with-player-window",
    ],
    apply: (document) => withTokens(document, 200),
  },
];

const PROBE_TOKEN_POSITION = { x: 800, y: 500 };

function tokenTemplate(index, gridSize) {
  const columns = 40;
  const gridPosition = {
    x: 40 + ((index % columns) * gridSize) / 2 + 20,
    y: 40 + Math.floor(index / columns) * 26 + 20,
  };
  const position =
    index === 0
      ? PROBE_TOKEN_POSITION
      : Math.abs(gridPosition.x - PROBE_TOKEN_POSITION.x) < 160 &&
          Math.abs(gridPosition.y - PROBE_TOKEN_POSITION.y) < 60
        ? { x: gridPosition.x, y: gridPosition.y - 160 }
        : gridPosition;

  return {
    id: `perf-token-${index}`,
    name: `Token ${index + 1}`,
    x: position.x,
    y: position.y,
    size: 48,
    color: "#6366f1",
    imageDataUrl: null,
    variants: [],
    variantIndex: 0,
    frame: "circle",
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    showLabel: false,
    mirrorX: false,
    mirrorY: false,
    libraryId: null,
    stackOrder: index,
  };
}

function withProjection(document, patch) {
  const scenes = (document.scenes ?? []).map((scene) =>
    scene.id === document.activeSceneId ? { ...scene, ...patch } : scene,
  );

  return { ...document, ...patch, scenes };
}

function withTokens(document, count) {
  const template = document.tokens[0] ?? null;
  const gridSize = document.grid?.size ?? 50;
  const tokens = Array.from({ length: count }, (_, index) => ({
    ...(template ?? {}),
    ...tokenTemplate(index, gridSize),
  }));
  return withProjection(document, { tokens });
}

function withObjects(document, count) {
  const libraryItem = {
    id: "perf-object-library",
    name: "Objeto perf",
    imageDataUrl: null,
    defaultWidth: 60,
    defaultHeight: 60,
    defaultLayer: "below-tokens",
    lockAspectRatio: true,
  };
  const objects = Array.from({ length: count }, (_, index) => ({
    id: `perf-object-${index}`,
    libraryId: libraryItem.id,
    name: `Objeto ${index + 1}`,
    x: 30 + (((index % 40) * 38) % 1_500),
    y: 30 + Math.floor(index / 40) * 30,
    width: 60,
    height: 60,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    layer: "below-tokens",
    mirrorX: false,
    mirrorY: false,
    lockAspectRatio: true,
    stackOrder: -1_000 + index,
  }));
  return withProjection(
    { ...document, objectLibrary: [libraryItem] },
    { objects },
  );
}

function withFog(document, strokeCount) {
  const strokes = Array.from({ length: strokeCount }, (_, index) => {
    const baseX = 20 + ((index * 13) % 1_560);
    const baseY = 20 + ((index * 29) % 960);
    return {
      id: `perf-fog-${index}`,
      mode: index % 7 === 0 ? "reveal" : "hide",
      shape: "brush",
      size: 40,
      points: [
        { x: baseX, y: baseY },
        { x: baseX + 18, y: baseY + 12 },
        { x: baseX + 34, y: baseY + 4 },
      ],
    };
  });
  return withProjection(document, { fog: { baseHidden: false, strokes } });
}

function withScenes(document, sceneCount) {
  const activeScene = {
    id: document.activeSceneId,
    name: "Cena ativa",
    world: document.world,
    background: document.background,
    grid: document.grid,
    objects: document.objects,
    tokens: document.tokens,
    fog: document.fog,
  };
  const extras = Array.from({ length: sceneCount - 1 }, (_, index) => ({
    ...activeScene,
    id: `perf-scene-${index}`,
    name: `Cena ${index + 2}`,
    tokens: document.tokens.map((token, tokenIndex) => ({
      ...token,
      id: `perf-scene-${index}-token-${tokenIndex}`,
    })),
  }));
  return { ...document, scenes: [activeScene, ...extras] };
}

function withGifTokens(document, count) {
  const seeded = withTokens(document, count);
  const tokens = seeded.tokens.map((token) => ({
    ...token,
    imageDataUrl: ANIMATED_GIF_DATA_URL,
    frame: "none",
  }));
  return withProjection(seeded, { tokens });
}

function withImageTokens(document, count, dimension) {
  const seeded = withTokens(document, count);
  const tokens = seeded.tokens.map((token, index) => ({
    ...token,
    imageDataUrl: rasterDataUrl(dimension, dimension - index),
    frame: "none",
  }));
  return withProjection(seeded, { tokens });
}

function withRasterBackground(document, dimension) {
  return withProjection(document, {
    background: {
      ...document.background,
      imageDataUrl: rasterDataUrl(dimension, dimension),
      imageName: `perf-map-${dimension}.png`,
      fit: "contain",
    },
  });
}

function run(command, commandArgs, label) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, commandArgs, {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", rejectPromise);
    child.on("exit", (code) => {
      if (code === 0) {
        resolvePromise();
      } else {
        rejectPromise(
          new Error(`${label} falhou (código ${code}).\n${stderr}`),
        );
      }
    });
  });
}

async function waitForServer() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }
    } catch {}
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 150));
  }
  throw new Error("O servidor de preview não iniciou em 30 segundos.");
}

async function waitForGuestDocument(page) {
  await page.waitForFunction(
    () =>
      new Promise((resolvePromise) => {
        const request = indexedDB.open("things-of-the-mester");
        request.onerror = () => resolvePromise(false);
        request.onsuccess = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains("tabletop-document-meta")) {
            resolvePromise(false);
            return;
          }
          const read = database
            .transaction("tabletop-document-meta", "readonly")
            .objectStore("tabletop-document-meta")
            .get("active");
          read.onsuccess = () => resolvePromise(Boolean(read.result));
          read.onerror = () => resolvePromise(false);
        };
      }),
    undefined,
    { timeout: 15_000 },
  );
}

async function seedFixture(page, fixtureName) {
  const applySource = fixtures
    .concat()
    .find((fixture) => fixture.name === fixtureName);
  if (!applySource) {
    throw new Error(`Fixture desconhecida: ${fixtureName}`);
  }

  const read = () =>
    page.evaluate(
      () =>
        new Promise((resolvePromise) => {
          const request = indexedDB.open("things-of-the-mester");
          request.onerror = () =>
            resolvePromise({ error: String(request.error) });
          request.onsuccess = async () => {
            const database = request.result;
            if (!database.objectStoreNames.contains("tabletop-document-meta")) {
              resolvePromise({ error: "store ausente" });
              return;
            }
            const readValue = (read) =>
              new Promise((resolve, reject) => {
                read.onerror = () => reject(read.error);
                read.onsuccess = () => resolve(read.result);
              });
            try {
              const metadataTransaction = database.transaction(
                ["tabletop-document-meta", "tabletop-libraries"],
                "readonly",
              );
              const [header, libraries] = await Promise.all([
                readValue(
                  metadataTransaction
                    .objectStore("tabletop-document-meta")
                    .get("active"),
                ),
                readValue(
                  metadataTransaction
                    .objectStore("tabletop-libraries")
                    .get("active"),
                ),
              ]);
              if (!header) {
                resolvePromise({ document: null });
                return;
              }
              const sceneTransaction = database.transaction(
                "tabletop-scenes",
                "readonly",
              );
              const sceneStore = sceneTransaction.objectStore("tabletop-scenes");
              const scenes = await Promise.all(
                header.sceneIds.map((sceneId) =>
                  readValue(sceneStore.get(`active:${sceneId}`)),
                ),
              );
              const activeScene = scenes.find(
                (scene) => scene?.id === header.activeSceneId,
              );
              resolvePromise({
                document: activeScene
                  ? {
                      ...header,
                      ...activeScene,
                      scenes,
                      tokenLibrary: libraries?.tokenLibrary ?? [],
                      objectLibrary: libraries?.objectLibrary ?? [],
                    }
                  : null,
              });
            } catch (error) {
              resolvePromise({ error: String(error) });
            }
          };
        }),
    );

  let result = await read();
  for (let attempt = 0; attempt < 20 && !result?.document; attempt += 1) {
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 250));
    result = await read();
  }

  const current = result?.document ?? null;
  if (!current) {
    throw new Error(
      `O documento local do convidado não existe (${result?.error ?? "leitura vazia"}).`,
    );
  }

  const next = {
    ...applySource.apply(current),
    updatedAt: new Date().toISOString(),
  };

  await page.evaluate(
    (document) =>
      new Promise((resolvePromise, rejectPromise) => {
        const request = indexedDB.open("things-of-the-mester");
        request.onerror = () => rejectPromise(request.error);
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction(
            [
              "tabletop-documents",
              "tabletop-document-meta",
              "tabletop-libraries",
              "tabletop-scenes",
            ],
            "readwrite",
          );
          transaction.objectStore("tabletop-documents").delete("active");
          transaction.objectStore("tabletop-document-meta").put(
            {
              version: document.version,
              title: document.title,
              activeSceneId: document.activeSceneId,
              sceneIds: document.scenes.map((scene) => scene.id),
              updatedAt: document.updatedAt,
            },
            "active",
          );
          transaction.objectStore("tabletop-libraries").put(
            {
              tokenLibrary: document.tokenLibrary,
              objectLibrary: document.objectLibrary,
            },
            "active",
          );
          const sceneStore = transaction.objectStore("tabletop-scenes");
          sceneStore.clear();
          for (const scene of document.scenes) {
            sceneStore.put(scene, `active:${scene.id}`);
          }
          try {
            localStorage.removeItem("things-of-the-mester:tabletop:v1");
            for (const key of Object.keys(localStorage)) {
              if (key.startsWith("mester-tabletop-remote-emergency:")) {
                localStorage.removeItem(key);
              }
            }
          } catch {}
          transaction.oncomplete = () => resolvePromise(undefined);
          transaction.onerror = () => rejectPromise(transaction.error);
          transaction.onabort = () => rejectPromise(transaction.error);
        };
      }),
    next,
  );

  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".stage-host").waitFor();

  const mounted = await page
    .locator(".canvas-area > .stage-host")
    .evaluate((stage) => ({
      tokens: Number(stage.getAttribute("data-token-count")),
      objects: Number(stage.getAttribute("data-object-count")),
      fog: Number(stage.getAttribute("data-fog-stroke-count")),
    }));

  if (mounted.tokens !== next.tokens.length) {
    throw new Error(
      `A fixture ${fixtureName} não carregou: esperados ${next.tokens.length} tokens, montados ${mounted.tokens}.`,
    );
  }

  return mounted;
}

async function stageGeometry(page) {
  return page.locator(".canvas-area > .stage-host").evaluate((stage) => {
    const bounds = stage.getBoundingClientRect();
    return {
      left: bounds.left,
      top: bounds.top,
      width: bounds.width,
      height: bounds.height,
      viewportX: Number(stage.getAttribute("data-viewport-x")),
      viewportY: Number(stage.getAttribute("data-viewport-y")),
      scale: Number(stage.getAttribute("data-viewport-scale")),
    };
  });
}

async function worldToScreen(page, point) {
  const geometry = await stageGeometry(page);
  return {
    x: geometry.left + geometry.viewportX + point.x * geometry.scale,
    y: geometry.top + geometry.viewportY + point.y * geometry.scale,
  };
}

async function installBenchmarkHarness(page) {
  await page.addInitScript(() => {
    const layerNames = [
      "background-layer",
      "grid-layer",
      "entities-layer",
      "interaction-layer",
      "selection-layer",
      "drawings-layer",
      "fog-layer",
      "measurement-layer",
    ];
    const canvasStats = new Map();
    const inputSamples = [];
    const pointerUpSamples = [];
    const persistenceCalls = [];
    const persistenceTransactions = [];
    const longTaskEntries = [];
    let canvasAllocations = 0;
    let longTaskCount = 0;
    let longTaskTotal = 0;
    let longTaskMax = 0;
    let longTaskSupported = false;
    let frameCount = 0;
    let droppedApprox = 0;
    let frameMaxGap = 0;
    let lastFrameAt = 0;
    let startedAt = performance.now();
    let pointerActive = false;
    let gestureStarts = 0;
    let persistenceMode = "full";

    const originalPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function measuredPut(...putArgs) {
      const at = performance.now();
      const effectiveArgs =
        persistenceMode === "minimal" && this.name === "tabletop-scenes"
          ? [{ id: putArgs[0]?.id }, ...putArgs.slice(1)]
          : putArgs;
      try {
        return originalPut.apply(this, effectiveArgs);
      } finally {
        persistenceCalls.push({
          at,
          duration: performance.now() - at,
          operation: "put",
          store: this.name,
        });
      }
    };

    const originalDelete = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = function measuredDelete(...deleteArgs) {
      const at = performance.now();
      try {
        return originalDelete.apply(this, deleteArgs);
      } finally {
        persistenceCalls.push({
          at,
          duration: performance.now() - at,
          operation: "delete",
          store: this.name,
        });
      }
    };

    const originalTransaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function measuredTransaction(
      storeNames,
      mode,
      options,
    ) {
      const at = performance.now();
      const transaction = originalTransaction.call(
        this,
        storeNames,
        mode,
        options,
      );
      const names = Array.from(transaction.objectStoreNames);
      const finish = (status) => {
        persistenceTransactions.push({
          at,
          duration: performance.now() - at,
          mode: transaction.mode,
          status,
          stores: names,
        });
      };
      transaction.addEventListener("complete", () => finish("complete"), {
        once: true,
      });
      transaction.addEventListener("abort", () => finish("abort"), {
        once: true,
      });
      return transaction;
    };

    const originalCreateElement = Document.prototype.createElement;
    Document.prototype.createElement = function patchedCreateElement(
      name,
      options,
    ) {
      const element = originalCreateElement.call(this, name, options);
      if (String(name).toLowerCase() === "canvas") canvasAllocations += 1;
      return element;
    };

    const contextPrototype = globalThis.CanvasRenderingContext2D?.prototype;
    if (contextPrototype) {
      const originalClearRect = contextPrototype.clearRect;
      contextPrototype.clearRect = function patchedClearRect(...args) {
        const stats = canvasStats.get(this.canvas) ?? { clears: 0 };
        stats.clears += 1;
        canvasStats.set(this.canvas, stats);
        return originalClearRect.apply(this, args);
      };
    }

    const recordInput = () => {
      if (!pointerActive) return;
      const at = performance.now();
      requestAnimationFrame(() => {
        inputSamples.push(performance.now() - at);
        if (inputSamples.length > 2_000) inputSamples.shift();
      });
    };
    addEventListener("pointerdown", () => {
      pointerActive = true;
      gestureStarts += 1;
    }, true);
    addEventListener("pointerup", () => {
      pointerActive = false;
      const at = performance.now();
      queueMicrotask(() => {
        pointerUpSamples.push({ at, duration: performance.now() - at });
      });
    }, true);
    addEventListener("pointercancel", () => {
      pointerActive = false;
    }, true);
    addEventListener("pointermove", recordInput, true);

    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          longTaskCount += 1;
          longTaskTotal += entry.duration;
          longTaskMax = Math.max(longTaskMax, entry.duration);
          longTaskEntries.push({
            at: entry.startTime,
            duration: entry.duration,
          });
        }
      });
      observer.observe({ type: "longtask" });
      longTaskSupported = true;
    } catch {}

    const frame = (timestamp) => {
      if (lastFrameAt > 0) {
        const gap = timestamp - lastFrameAt;
        frameCount += 1;
        frameMaxGap = Math.max(frameMaxGap, gap);
        if (gap > 25) {
          droppedApprox += Math.max(1, Math.round(gap / 16.7) - 1);
        }
      }
      lastFrameAt = timestamp;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);

    const summarize = (samples) => {
      if (samples.length === 0) {
        return { count: 0, totalMs: 0, maxMs: 0, p95Ms: 0, samples: [] };
      }
      const sorted = [...samples].sort((left, right) => left - right);
      const totalMs = samples.reduce((total, value) => total + value, 0);
      return {
        count: samples.length,
        totalMs,
        maxMs: sorted.at(-1) ?? 0,
        p95Ms: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))],
        samples: [...samples],
      };
    };

    const reset = (nextPersistenceMode = "full") => {
      persistenceMode = nextPersistenceMode;
      canvasStats.clear();
      inputSamples.length = 0;
      pointerUpSamples.length = 0;
      persistenceCalls.length = 0;
      persistenceTransactions.length = 0;
      longTaskEntries.length = 0;
      canvasAllocations = 0;
      longTaskCount = 0;
      longTaskTotal = 0;
      longTaskMax = 0;
      frameCount = 0;
      droppedApprox = 0;
      frameMaxGap = 0;
      lastFrameAt = 0;
      gestureStarts = 0;
      startedAt = performance.now();
    };

    const report = () => {
      const layers = {};
      const canvases = document.querySelectorAll(
        ".canvas-area > .stage-host .konvajs-content > canvas",
      );
      canvases.forEach((canvas, index) => {
        const stats = canvasStats.get(canvas) ?? { clears: 0 };
        layers[layerNames[index] ?? `layer-${index}`] = {
          drawScene: stats.clears,
          drawHit: 0,
          drawHitCalls: 0,
          batchDraw: 0,
        };
      });
      return {
        enabled: true,
        startedAt,
        durationMs: performance.now() - startedAt,
        layers,
        spans: {},
        externalPhases: {
          pointerUp: summarize(pointerUpSamples.map((sample) => sample.duration)),
          persistenceCallStats: summarize(
            persistenceCalls.map((sample) => sample.duration),
          ),
          persistenceTransactionStats: summarize(
            persistenceTransactions.map((sample) => sample.duration),
          ),
          pointerUpSamples: [...pointerUpSamples],
          persistenceCalls: [...persistenceCalls],
          persistenceTransactions: [...persistenceTransactions],
          longTaskEntries: [...longTaskEntries],
        },
        inputToPaint: summarize(inputSamples),
        longTasks: {
          supported: longTaskSupported,
          count: longTaskCount,
          totalMs: longTaskTotal,
          maxMs: longTaskMax,
        },
        frames: {
          count: frameCount,
          droppedApprox,
          maxGapMs: frameMaxGap,
        },
        counters: {
          "canvas.allocations": canvasAllocations,
          "drag.start": gestureStarts,
        },
      };
    };

    Object.defineProperty(window, "__tabletopBenchmark", {
      value: { reset, report },
      configurable: false,
      writable: false,
    });
  });
}

async function resetPerf(page) {
  await page.evaluate(
    (mode) => window.__tabletopBenchmark?.reset(mode),
    minimalPersistence ? "minimal" : "full",
  );
}

async function readPerf(page) {
  return page.evaluate(() => window.__tabletopBenchmark?.report() ?? null);
}

async function readHeapBytes(page) {
  return page.evaluate(() => {
    const memory = performance.memory;
    return memory && Number.isFinite(memory.usedJSHeapSize)
      ? memory.usedJSHeapSize
      : null;
  });
}

async function dragGesture(page, origin, durationMs, radius = 90) {
  await page.mouse.move(origin.x, origin.y);
  await page.mouse.down();

  const started = Date.now();
  let step = 0;
  let lastPosition = origin;
  while (Date.now() - started < durationMs) {
    const angle = (step / 30) * Math.PI * 2;
    lastPosition = {
      x: origin.x + Math.cos(angle) * radius,
      y: origin.y + Math.sin(angle) * radius,
    };
    await page.mouse.move(lastPosition.x, lastPosition.y);
    step += 1;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 16));
  }

  await page.mouse.up();
  return lastPosition;
}

async function linearDragGesture(page, origin, deltaX, steps = 8) {
  await page.mouse.move(origin.x, origin.y);
  await page.mouse.down();
  for (let step = 1; step <= steps; step += 1) {
    await page.mouse.move(origin.x + (deltaX * step) / steps, origin.y);
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 16));
  }
  await page.mouse.up();
}

async function hasSelection(page, timeoutMs = 2_000) {
  return page
    .waitForFunction(
      () =>
        Boolean(
          document
            .querySelector(".canvas-area > .stage-host")
            ?.getAttribute("data-keyboard-position"),
        ),
      undefined,
      { timeout: timeoutMs },
    )
    .then(() => true)
    .catch(() => false);
}

async function selectProbeToken(page) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const point = await worldToScreen(page, firstTokenPosition());
    await page.mouse.click(point.x, point.y);
    if (await hasSelection(page)) {
      return selectedEntityPosition(page);
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 300));
  }
  throw new Error("Nenhuma entidade foi selecionada pelo clique de sondagem.");
}

async function setDocumentVisibility(page, state) {
  await page.evaluate((visibility) => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
}

async function forceHiddenFlush(page) {
  await setDocumentVisibility(page, "hidden");
  await new Promise((resolvePromise) => setTimeout(resolvePromise, 900));
  await setDocumentVisibility(page, "visible");
  await new Promise((resolvePromise) => setTimeout(resolvePromise, 300));
}

async function openPlayerMonitor(page) {
  await page.getByRole("button", { name: "Medição, painéis e telas" }).click();
  await page.getByRole("menuitem", { name: "Monitor embutido" }).click();
  await page.locator(".player-monitor-preview .stage-host").waitFor();
}

async function warmUpFirstCommit(page) {
  const before = await selectProbeToken(page);
  await new Promise((resolvePromise) => setTimeout(resolvePromise, 400));
  await linearDragGesture(page, await worldToScreen(page, before), 40);
  await waitForKeyboardPositionChange(page, before);
  await new Promise((resolvePromise) => setTimeout(resolvePromise, 600));
  return selectedEntityPosition(page);
}

async function waitForKeyboardPositionChange(page, previous) {
  await page.waitForFunction(
    ({ x, y }) =>
      document
        .querySelector(".canvas-area > .stage-host")
        ?.getAttribute("data-keyboard-position") !== `${x},${y}`,
    previous,
    { timeout: 3_000 },
  );
}

async function selectedEntityPosition(page) {
  const value = await page
    .locator(".canvas-area > .stage-host")
    .getAttribute("data-keyboard-position");
  const [x, y] = String(value ?? "")
    .split(",")
    .map(Number);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error("A entidade selecionada não expôs uma posição válida.");
  }
  return { x, y };
}

async function wheelBurst(page, center, events = 20) {
  await page.mouse.move(center.x, center.y);
  for (let index = 0; index < events; index += 1) {
    await page.mouse.wheel(0, index % 2 === 0 ? -120 : -120);
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 12));
  }
  await new Promise((resolvePromise) => setTimeout(resolvePromise, 400));
}

const gestures = [
  {
    name: "drag-selected-token",
    description: "Drag de token selecionado por 5 s",
    run: async (page) => {
      const world = await warmUpFirstCommit(page);
      const point = await worldToScreen(page, world);
      await resetPerf(page);
      await dragGesture(page, point, 5_000);
    },
  },
  {
    name: "drag-unselected-token",
    description: "Drag de token não selecionado por 5 s",
    run: async (page) => {
      const world = await warmUpFirstCommit(page);
      const point = await worldToScreen(page, world);
      await page.keyboard.press("Escape");
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 600));
      await resetPerf(page);
      await dragGesture(page, point, 5_000);
    },
  },
  {
    name: "wheel-burst",
    description: "Burst de 20 eventos de wheel",
    run: async (page) => {
      const geometry = await stageGeometry(page);
      await resetPerf(page);
      await wheelBurst(page, {
        x: geometry.left + geometry.width / 2,
        y: geometry.top + geometry.height / 2,
      });
    },
  },
  {
    name: "first-commit-after-load",
    description: "Primeiro commit depois da carga (custo a frio)",
    run: async (page) => {
      await selectProbeToken(page);
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 900));
      await resetPerf(page);
      const before = await selectedEntityPosition(page);
      await linearDragGesture(page, await worldToScreen(page, before), 40);
      await waitForKeyboardPositionChange(page, before);
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 600));
    },
  },
  {
    name: "twenty-drags-then-forced-flush",
    description: "20 drags sem gravar, depois um flush forçado (aba escondida)",
    run: async (page) => {
      await warmUpFirstCommit(page);
      await forceHiddenFlush(page);
      await resetPerf(page);
      for (let index = 0; index < 20; index += 1) {
        const before = await selectedEntityPosition(page);
        const point = await worldToScreen(page, before);
        await linearDragGesture(page, point, index % 2 === 0 ? 40 : -40);
        await waitForKeyboardPositionChange(page, before);
        await new Promise((resolvePromise) => setTimeout(resolvePromise, 300));
      }
      await forceHiddenFlush(page);
    },
  },
  {
    name: "drag-monitor-open",
    description: "Drag com monitor local aberto em modo leve",
    extended: true,
    run: async (page) => {
      await openPlayerMonitor(page);
      const world = await warmUpFirstCommit(page);
      const point = await worldToScreen(page, world);
      await resetPerf(page);
      await dragGesture(page, point, 5_000);
    },
  },
  {
    name: "drag-monitor-minimized",
    description: "Drag com monitor local minimizado",
    extended: true,
    run: async (page) => {
      await openPlayerMonitor(page);
      await page.getByRole("button", { name: "Minimizar monitor" }).click();
      await page.locator(".player-monitor.is-minimized").waitFor();
      const world = await warmUpFirstCommit(page);
      const point = await worldToScreen(page, world);
      await resetPerf(page);
      await dragGesture(page, point, 5_000);
    },
  },
  {
    name: "drag-with-player-window",
    description: "Drag com Player em uma segunda janela",
    extended: true,
    run: async (page) => {
      const popupPromise = page.waitForEvent("popup");
      await page.getByRole("button", { name: "Medição, painéis e telas" }).click();
      await page.getByRole("menuitem", { name: "Abrir em nova janela" }).click();
      const player = await popupPromise;
      try {
        await player.locator(".player-view .stage-host").waitFor({ timeout: 20_000 });
        const world = await warmUpFirstCommit(page);
        const point = await worldToScreen(page, world);
        await resetPerf(page);
        await dragGesture(page, point, 5_000);
      } finally {
        await player.close();
      }
    },
  },
];

function firstTokenPosition() {
  return PROBE_TOKEN_POSITION;
}

function formatStats(stats) {
  if (!stats || stats.count === 0) {
    return "—";
  }
  return `p95 ${stats.p95Ms.toFixed(1)}ms · max ${stats.maxMs.toFixed(1)}ms · n=${stats.count}`;
}

function percentile(samples, fraction) {
  if (!samples || samples.length === 0) {
    return 0;
  }
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[
    Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))
  ];
}

function evaluateTargets(gestureName, report) {
  const failures = [];
  const p95 = report.inputToPaint.p95Ms;
  const p99 = percentile(report.inputToPaint.samples, 0.99);

  if (
    (gestureName.includes("drag") ||
      gestureName === "first-commit-after-load") &&
    (report.counters["drag.start"] ?? 0) === 0
  ) {
    failures.push(
      "o gesto não iniciou nenhum drag — a medição é inválida (o ponteiro não pegou a entidade)",
    );
  }

  if (gestureName.startsWith("drag") && report.inputToPaint.count > 0) {
    if (p95 > TARGETS.inputToPaintP95Ms) {
      failures.push(
        `input-to-paint p95 ${p95.toFixed(1)}ms > ${TARGETS.inputToPaintP95Ms}ms`,
      );
    }
    if (p99 > TARGETS.inputToPaintP99Ms) {
      failures.push(
        `input-to-paint p99 ${p99.toFixed(1)}ms > ${TARGETS.inputToPaintP99Ms}ms`,
      );
    }
    const entitiesDraws = report.layers["entities-layer"]?.drawScene ?? 0;
    const interactionDraws = report.layers["interaction-layer"]?.drawScene ?? 0;
    const allowedEntitiesDraws = Math.max(
      6,
      Math.round(interactionDraws * TARGETS.entitiesLayerDrawRatioDuringDrag),
    );
    if (entitiesDraws > allowedEntitiesDraws) {
      failures.push(
        `entities-layer desenhou ${entitiesDraws}x contra ${interactionDraws}x da interaction-layer: o redraw está acompanhando os quadros (máx ${allowedEntitiesDraws})`,
      );
    }
  }

  const longTaskBudgetMs =
    gestureName === "first-commit-after-load"
      ? TARGETS.maxFirstCommitLongTaskMs
      : TARGETS.maxLongTaskMs;

  if (report.longTasks.maxMs > longTaskBudgetMs) {
    failures.push(
      `long task de ${report.longTasks.maxMs.toFixed(1)}ms > ${longTaskBudgetMs}ms`,
    );
  } else if (
    !report.longTasks.supported &&
    report.frames.maxGapMs > TARGETS.maxLongTaskMs
  ) {
    failures.push(
      `gap de quadro de ${report.frames.maxGapMs.toFixed(1)}ms > ${TARGETS.maxLongTaskMs}ms`,
    );
  }

  if (gestureName === "wheel-burst") {
    const allocations = report.counters["canvas.allocations"] ?? 0;
    if (allocations > TARGETS.maxCanvasAllocationsPerWheelBurst) {
      failures.push(
        `${allocations} canvases alocados no burst (meta ≤ ${TARGETS.maxCanvasAllocationsPerWheelBurst})`,
      );
    }
  }

  if (
    gestureName === "twenty-drags-then-forced-flush" &&
    (report.counters["drag.start"] ?? 0) !== 20
  ) {
    failures.push(
      `${report.counters["drag.start"] ?? 0} drags iniciados; esperados 20`,
    );
  }

  if (gestureName === "twenty-drags-then-forced-flush") {
    const pointerUps = report.externalPhases.pointerUp.count;
    const sceneWrites = report.externalPhases.persistenceCalls.filter(
      (call) => call.operation === "put" && call.store === "tabletop-scenes",
    ).length;
    if (pointerUps !== 20) {
      failures.push(`${pointerUps} pointerups observados; esperados 20`);
    }
    if (sceneWrites < 1) {
      failures.push("o flush forçado não persistiu a cena");
    }
    if (sceneWrites > TARGETS.maxSceneWritesPerTwentyDrags) {
      failures.push(
        `${sceneWrites} gravações de cena em 20 drags (meta ≤ ${TARGETS.maxSceneWritesPerTwentyDrags}: nada deve ser gravado ao soltar)`,
      );
    }
  }

  return { p95, p99, failures };
}

if (!skipBuild) {
  process.stdout.write("Compilando build de produção...\n");
  await run(process.execPath, [viteEntry, "build"], "vite build");
}

process.stdout.write(
  `Benchmark: ${resolvedBrowserName}, DPR ${deviceScaleFactors.join(",")}, ` +
    `${extended ? "matriz estendida" : "matriz rápida"}, ` +
    `${noViewportCache ? "sem" : "com"} cache transitório de viewport.\n`,
);

const server = spawn(
  process.execPath,
  [
    viteEntry,
    "preview",
    "--host",
    "127.0.0.1",
    "--port",
    String(port),
    "--strictPort",
  ],
  { cwd: root, stdio: ["ignore", "pipe", "pipe"], windowsHide: true },
);

let browser;
let browserVersion = null;
const results = [];
let failureCount = 0;

try {
  await waitForServer();
  browser = await browserType.launch({
    executablePath,
    headless: !headed,
    args:
      headed || browserName === "firefox"
        ? []
        : ["--enable-gpu", "--use-gl=angle", "--enable-precise-memory-info"],
  });
  browserVersion = browser.version();

  const selectedFixtures = onlyFixture
    ? fixtures.filter((fixture) => fixture.name === onlyFixture)
    : fixtures.filter((fixture) => extended || !fixture.extended);

  if (selectedFixtures.length === 0) {
    throw new Error(`Nenhuma fixture corresponde a "${onlyFixture}".`);
  }

  for (const deviceScaleFactor of deviceScaleFactors) {
    for (const fixture of selectedFixtures) {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 960 },
        deviceScaleFactor,
      });
      await installBenchmarkHarness(page);

      await page.goto(guestUrl, { waitUntil: "networkidle" });
      await page.locator(".stage-host").waitFor();
      await waitForGuestDocument(page);
      await seedFixture(page, fixture.name);

      const perfAvailable = await page.evaluate(() =>
        Boolean(window.__tabletopBenchmark?.report),
      );
      if (!perfAvailable) {
        throw new Error(
          "O harness externo de benchmark não foi instalado na página.",
        );
      }

      const selectedGestures = onlyGesture
        ? gestures.filter((gesture) => gesture.name === onlyGesture)
        : fixture.gestures
          ? gestures.filter((gesture) =>
              fixture.gestures.includes(gesture.name),
            )
          : gestures.filter((gesture) => !gesture.extended);
      if (selectedGestures.length === 0) {
        throw new Error(`Nenhum gesto corresponde a "${onlyGesture}".`);
      }

      for (const gesture of selectedGestures) {
        await seedFixture(page, fixture.name);
        await new Promise((resolvePromise) =>
          setTimeout(resolvePromise, 1_500),
        );

        const heapBeforeBytes = await readHeapBytes(page);
        await resetPerf(page);
        const cdp = cpuProfileArg
          ? await page.context().newCDPSession(page)
          : null;
        if (cdp) {
          await cdp.send("Profiler.enable");
          await cdp.send("Profiler.start");
        }
        await gesture.run(page);
        await new Promise((resolvePromise) => setTimeout(resolvePromise, 700));
        if (cdp) {
          const { profile } = await cdp.send("Profiler.stop");
          const profilePath = resolve(root, cpuProfileArg.split("=")[1]);
          writeFileSync(profilePath, JSON.stringify(profile));
          await cdp.detach();
        }
        const report = await readPerf(page);
        const heapAfterBytes = await readHeapBytes(page);
        const heapDeltaBytes =
          heapBeforeBytes === null || heapAfterBytes === null
            ? null
            : heapAfterBytes - heapBeforeBytes;
        const evaluation = evaluateTargets(gesture.name, report);
        failureCount += evaluation.failures.length;
        results.push({
          fixture: fixture.name,
          gesture: gesture.name,
          deviceScaleFactor,
          heapBeforeBytes,
          heapAfterBytes,
          heapDeltaBytes,
          report,
          evaluation,
        });

        process.stdout.write(
          `\n[${fixture.name} @ DPR ${deviceScaleFactor}] ${gesture.description}\n` +
            `  input→paint: ${formatStats(report.inputToPaint)} (p99 ${evaluation.p99.toFixed(1)}ms)\n` +
            `  long tasks : ${report.longTasks.count} (max ${report.longTasks.maxMs.toFixed(1)}ms)\n` +
            `  frames     : ${report.frames.count} (dropped≈${report.frames.droppedApprox}, maior gap ${report.frames.maxGapMs.toFixed(1)}ms)\n` +
            `  heap delta : ${heapDeltaBytes === null ? "indisponível" : `${(heapDeltaBytes / 1_048_576).toFixed(1)} MiB`}\n` +
            `  layers     : ${
              Object.entries(report.layers)
                .map(
                  ([name, stats]) =>
                    `${name} scene=${stats.drawScene} hit=${stats.drawHit}/${stats.drawHitCalls}`,
                )
                .join(" | ") || "—"
            }\n` +
            `  spans      : ${
              Object.entries(report.spans)
                .map(([name, stats]) => `${name} ${formatStats(stats)}`)
                .join("\n               ") || "—"
            }\n` +
            `  external   : pointerup ${formatStats(report.externalPhases.pointerUp)} | IDB calls ${formatStats(report.externalPhases.persistenceCallStats)} | IDB tx ${formatStats(report.externalPhases.persistenceTransactionStats)}\n` +
            `  counters   : ${
              Object.entries(report.counters)
                .map(([name, value]) => `${name}=${value}`)
                .join(" ") || "—"
            }\n` +
            (evaluation.failures.length > 0
              ? `  ✗ ${evaluation.failures.join("\n  ✗ ")}\n`
              : "  ✓ metas atendidas\n"),
        );
      }

      await page.close();
    }
  }

  process.stdout.write(
    `\n${results.length} medições concluídas, ${failureCount} desvios das metas.\n`,
  );
} finally {
  if (jsonArg) {
    const outputPath = resolve(root, jsonArg.split("=")[1]);
    writeFileSync(
      outputPath,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          headed,
          browser: resolvedBrowserName,
          browserVersion,
          executablePath,
          extended,
          deviceScaleFactors,
          viewportCache: !noViewportCache,
          targets: TARGETS,
          results,
        },
        null,
        2,
      ),
    );
    process.stdout.write(`\nTrace salvo em ${outputPath}\n`);
  }

  await browser?.close();
  server.kill();
}

process.exitCode = failureCount > 0 ? 1 : 0;
