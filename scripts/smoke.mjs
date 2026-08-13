import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = 4175;
const url = `http://127.0.0.1:${port}`;
const guestUrl = `${url}/guest`;
const viteEntry = join(root, "node_modules", "vite", "bin", "vite.js");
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
  process.env["PROGRAMFILES(X86)"] &&
    join(
      process.env["PROGRAMFILES(X86)"],
      "Microsoft",
      "Edge",
      "Application",
      "msedge.exe",
    ),
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const executablePath = chromeCandidates.find((candidate) =>
  existsSync(candidate),
);

if (!executablePath) {
  throw new Error(
    "Chrome/Edge não encontrado. Defina PLAYWRIGHT_CHROME_PATH para rodar o smoke test.",
  );
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function assertPanelDoesNotCoverStage(page, panelSelector, panelName) {
  const geometry = await page.evaluate((selector) => {
    const stage = document.querySelector(".stage-host");
    const panel = document.querySelector(selector);
    if (!stage || !panel) {
      return null;
    }

    const stageBounds = stage.getBoundingClientRect();
    const panelBounds = panel.getBoundingClientRect();
    return {
      overlapWidth: Math.max(
        0,
        Math.min(stageBounds.right, panelBounds.right) -
          Math.max(stageBounds.left, panelBounds.left),
      ),
      overlapHeight: Math.max(
        0,
        Math.min(stageBounds.bottom, panelBounds.bottom) -
          Math.max(stageBounds.top, panelBounds.top),
      ),
    };
  }, panelSelector);

  assert(geometry, `Não foi possível comparar a mesa com ${panelName}.`);
  assert(
    geometry.overlapWidth <= 1 || geometry.overlapHeight <= 1,
    `${panelName} está cobrindo a área interativa da mesa.`,
  );
}

async function worldPointOnScreen(page, point) {
  return page
    .locator(".canvas-area > .stage-host")
    .evaluate((stage, worldPoint) => {
      const bounds = stage.getBoundingClientRect();
      const viewportX = Number(stage.getAttribute("data-viewport-x"));
      const viewportY = Number(stage.getAttribute("data-viewport-y"));
      const viewportScale = Number(stage.getAttribute("data-viewport-scale"));
      return {
        x: bounds.left + viewportX + worldPoint.x * viewportScale,
        y: bounds.top + viewportY + worldPoint.y * viewportScale,
      };
    }, point);
}

async function dropImageAt(page, point, file) {
  await page.locator(".canvas-area > .stage-host").evaluate(
    (stage, payload) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(
        new File([new Uint8Array(payload.bytes)], payload.name, {
          type: payload.mimeType,
        }),
      );
      const target = document.elementFromPoint(
        payload.point.x,
        payload.point.y,
      );
      (target ?? stage).dispatchEvent(
        new DragEvent("drop", {
          bubbles: true,
          cancelable: true,
          clientX: payload.point.x,
          clientY: payload.point.y,
          dataTransfer,
        }),
      );
    },
    {
      point,
      name: file.name,
      mimeType: file.mimeType,
      bytes: Array.from(file.buffer),
    },
  );
}

async function visibleWorldGesture(page, horizontalOffset = 0) {
  return page.locator(".stage-host").evaluate((stage, offset) => {
    const bounds = stage.getBoundingClientRect();
    const viewportX = Number(stage.getAttribute("data-viewport-x"));
    const viewportY = Number(stage.getAttribute("data-viewport-y"));
    const scale = Number(stage.getAttribute("data-viewport-scale"));
    const worldWidth = Number(stage.getAttribute("data-world-width"));
    const worldHeight = Number(stage.getAttribute("data-world-height"));
    const visible = {
      left: Math.max(0, -viewportX / scale),
      top: Math.max(0, -viewportY / scale),
      right: Math.min(worldWidth, (bounds.width - viewportX) / scale),
      bottom: Math.min(worldHeight, (bounds.height - viewportY) / scale),
    };
    const width = visible.right - visible.left;
    const height = visible.bottom - visible.top;
    const start = {
      x: visible.left + width * (0.4 + offset),
      y: visible.top + height * 0.4,
    };
    const end = {
      x: start.x + Math.min(180, width * 0.14),
      y: start.y + Math.min(180, height * 0.18),
    };
    const toScreen = (point) => ({
      x: bounds.left + viewportX + point.x * scale,
      y: bounds.top + viewportY + point.y * scale,
    });
    return { start: toScreen(start), end: toScreen(end) };
  }, horizontalOffset);
}

async function inspectGestureTargets(page, gesture) {
  return page.evaluate(({ start, end }) => {
    const stage = document.querySelector(".stage-host");
    const describe = (point) => {
      const target = document.elementFromPoint(point.x, point.y);
      return {
        insideStage: Boolean(stage && target && stage.contains(target)),
        target:
          target instanceof HTMLElement
            ? `${target.tagName}.${target.className}`
            : (target?.nodeName ?? "nenhum"),
      };
    };
    return {
      start,
      end,
      startTarget: describe(start),
      endTarget: describe(end),
      tool: stage?.getAttribute("data-tool"),
      shape: stage?.getAttribute("data-fog-shape"),
      viewport: {
        x: stage?.getAttribute("data-viewport-x"),
        y: stage?.getAttribute("data-viewport-y"),
        scale: stage?.getAttribute("data-viewport-scale"),
      },
    };
  }, gesture);
}

async function assertStageReceivesPointer(page) {
  const target = await page.locator(".stage-host").evaluate((stage) => {
    const bounds = stage.getBoundingClientRect();
    const element = document.elementFromPoint(
      bounds.left + bounds.width / 2,
      bounds.top + bounds.height / 2,
    );
    return {
      insideStage: Boolean(element && stage.contains(element)),
      target: element?.className || element?.tagName || "desconhecido",
    };
  });

  assert(
    target.insideStage,
    `Uma camada está bloqueando o centro da mesa: ${target.target}.`,
  );
}

async function waitForServer() {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }
    } catch {

    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 150));
  }
  throw new Error("O servidor Vite não iniciou em 20 segundos.");
}

const server = spawn(
  process.execPath,
  [viteEntry, "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
  {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  },
);
let browser;

try {
  await waitForServer();
  browser = await chromium.launch({ executablePath, headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  const browserErrors = [];

  page.on("pageerror", (error) =>
    browserErrors.push(error.stack || error.message),
  );
  page.on("console", (message) => {
    if (message.type() === "error") {
      browserErrors.push(message.text());
    }
  });

  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Sua história, visível na mesa." }).waitFor();
  await page
    .getByRole("button", { name: /Abrir uma mesa r[aá]pida/i })
    .click();
  await page.waitForURL(guestUrl);
  await page.locator(".stage-host").waitFor();
  await page.getByRole("navigation", { name: "Cenas da mesa" }).waitFor();
  await page.getByRole("button", { name: "Ocultar menus" }).click();
  await page.locator(".app-shell.menus-collapsed").waitFor();
  assert(
    await page.locator(".toolbar").isHidden(),
    "A barra de ferramentas continuou visível após clicar no cubo.",
  );
  assert(
    await page.locator(".scene-tabs").isHidden(),
    "As abas de cena continuaram visíveis após clicar no cubo.",
  );
  await assertStageReceivesPointer(page);
  await page.getByRole("button", { name: "Mostrar menus" }).click();
  await page.locator(".app-shell:not(.menus-collapsed)").waitFor();
  await page.locator(".toolbar").waitFor();
  await assertPanelDoesNotCoverStage(page, ".scene-tabs", "O menu de cenas");
  assert(
    (await page.locator(".scene-tabs-scroll").evaluate((element) => getComputedStyle(element).flexDirection)) === "column",
    "O menu de cenas não ficou vertical no desktop.",
  );
  const performanceButton = page.getByRole("button", {
    name: "Modo econômico",
    exact: true,
  });
  if ((await performanceButton.getAttribute("aria-pressed")) !== "true") {
    await performanceButton.click();
  }
  await page.locator('.stage-host[data-performance-mode="low"]').waitFor();
  const emptyScreenshot = join(tmpdir(), "mester-tabletop-empty.png");
  await page.screenshot({ path: emptyScreenshot, fullPage: true });

  const fixtureImages = await page.evaluate(async () => {
    const toBytes = (canvas) =>
      new Promise((resolvePromise, rejectPromise) => {
        canvas.toBlob(async (blob) => {
          if (!blob) {
            rejectPromise(new Error("Falha ao gerar fixture PNG."));
            return;
          }
          resolvePromise(Array.from(new Uint8Array(await blob.arrayBuffer())));
        }, "image/png");
      });

    const map = document.createElement("canvas");
    map.width = 800;
    map.height = 500;
    const mapContext = map.getContext("2d");
    const gradient = mapContext.createLinearGradient(0, 0, 800, 500);
    gradient.addColorStop(0, "#27313a");
    gradient.addColorStop(1, "#111820");
    mapContext.fillStyle = gradient;
    mapContext.fillRect(0, 0, 800, 500);
    mapContext.fillStyle = "#3b4650";
    mapContext.fillRect(70, 65, 280, 160);
    mapContext.fillRect(450, 245, 270, 175);
    mapContext.strokeStyle = "#87919b";
    mapContext.lineWidth = 8;
    mapContext.strokeRect(70, 65, 280, 160);
    mapContext.strokeRect(450, 245, 270, 175);
    mapContext.fillStyle = "#765945";
    mapContext.fillRect(345, 132, 110, 25);
    mapContext.fillRect(510, 215, 25, 35);

    const token = document.createElement("canvas");
    token.width = 160;
    token.height = 160;
    const tokenContext = token.getContext("2d");
    tokenContext.fillStyle = "rgba(0, 0, 0, 0)";
    tokenContext.clearRect(0, 0, 160, 160);
    tokenContext.fillStyle = "#d86f55";
    tokenContext.beginPath();
    tokenContext.moveTo(80, 10);
    tokenContext.lineTo(145, 130);
    tokenContext.lineTo(80, 105);
    tokenContext.lineTo(15, 130);
    tokenContext.closePath();
    tokenContext.fill();
    tokenContext.strokeStyle = "#ffe8dc";
    tokenContext.lineWidth = 7;
    tokenContext.stroke();
    tokenContext.fillStyle = "#2b1c1a";
    tokenContext.beginPath();
    tokenContext.arc(80, 63, 18, 0, Math.PI * 2);
    tokenContext.fill();

    const tokenVariant = document.createElement("canvas");
    tokenVariant.width = 160;
    tokenVariant.height = 160;
    const tokenVariantContext = tokenVariant.getContext("2d");
    tokenVariantContext.fillStyle = "rgba(0, 0, 0, 0)";
    tokenVariantContext.clearRect(0, 0, 160, 160);
    tokenVariantContext.fillStyle = "#527bd9";
    tokenVariantContext.beginPath();
    tokenVariantContext.arc(80, 80, 62, 0, Math.PI * 2);
    tokenVariantContext.fill();
    tokenVariantContext.strokeStyle = "#dce8ff";
    tokenVariantContext.lineWidth = 7;
    tokenVariantContext.stroke();
    tokenVariantContext.fillStyle = "#172344";
    tokenVariantContext.fillRect(52, 52, 56, 56);

    return {
      map: await toBytes(map),
      token: await toBytes(token),
      tokenVariant: await toBytes(tokenVariant),
    };
  });
  const mapPng = Buffer.from(fixtureImages.map);
  const tokenPng = Buffer.from(fixtureImages.token);
  const tokenVariantPng = Buffer.from(fixtureImages.tokenVariant);
  const animatedGif = Buffer.from(
    "R0lGODlhAQABAIAAAAAAAP///yH/C05FVFNDQVBFMi4wAwEAAAAh+QQACgAAACwAAAAAAQABAAACAkQBACH5BAAKAAAALAAAAAABAAEAAAICTAEAOw==",
    "base64",
  );
  await page
    .locator('input[type="file"][accept*="image/png"]')
    .first()
    .setInputFiles({
      name: "mapa-teste.png",
      mimeType: "image/png",
      buffer: mapPng,
    });
  await page.getByRole("heading", { name: "Fundo da mesa" }).waitFor();
  await page.getByRole("switch", { name: "Encaixar objetos" }).click();
  await page.getByRole("button", { name: "Fechar configurações" }).click();

  await page.getByRole("button", { name: "Efeitos", exact: true }).click();
  await page.getByRole("heading", { name: "Efeitos visuais" }).waitFor();
  await assertPanelDoesNotCoverStage(
    page,
    ".effects-panel",
    "O painel de efeitos",
  );
  await page.getByRole("button", { name: "Adicionar efeito" }).click();
  await page.getByRole("menuitem", { name: /Chuva/ }).click();
  await page.locator('.stage-host[data-effect-count="1"]').waitFor();
  await page.locator(".pixi-effects-overlay canvas").waitFor();
  assert(
    (await page
      .locator(".pixi-effects-overlay")
      .evaluate((overlay) => getComputedStyle(overlay).pointerEvents)) ===
      "none",
    "O overlay Pixi está interceptando eventos de ponteiro.",
  );
  await page.getByRole("switch", { name: "Desativar Chuva" }).click();
  await page.waitForTimeout(250);
  if (browserErrors.length > 0) {
    throw new Error(`Erros ao desativar efeito:\n${browserErrors.join("\n")}`);
  }
  await page.getByRole("switch", { name: "Ativar Chuva" }).click();
  await page.waitForTimeout(250);

  const rainColor = page.getByLabel("Cor de Chuva");
  await rainColor.evaluate((input) => {
    const colors = ["#8dbfff", "#75aeef", "#639bdd", "#4f87c9"];
    for (const color of colors) {
      input.value = color;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.getByText("#4F87C9", { exact: true }).waitFor();
  await rainColor.evaluate((input) => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForTimeout(100);
  assert(
    browserErrors.length === 0,
    `Erros ao alterar a cor do efeito:\n${browserErrors.join("\n")}`,
  );

  await page.getByRole("button", { name: "Adicionar efeito" }).click();
  await page.getByRole("menuitem", { name: /Fogo/ }).click();
  await page.locator('.stage-host[data-effect-count="2"]').waitFor();
  await page.getByRole("button", { name: "Posicionar", exact: true }).click();
  const effectStageBounds = await page.locator(".stage-host").boundingBox();
  assert(
    effectStageBounds,
    "A mesa não foi encontrada para posicionar o efeito.",
  );
  await page.mouse.click(
    effectStageBounds.x + effectStageBounds.width * 0.32,
    effectStageBounds.y + effectStageBounds.height * 0.34,
  );
  await page.getByText(/^Posição:/).waitFor();
  await assertStageReceivesPointer(page);

  const additionalEffects = [
    ["embers", "Brasas"],
    ["fireflies", "Vagalumes"],
    ["dust", "Poeira"],
    ["leaves", "Folhas"],
    ["bubbles", "Bolhas"],
    ["lightning", "Relâmpagos"],
    ["aurora", "Aurora"],
    ["portal", "Portal arcano"],
    ["ripple", "Ondulações"],
    ["bats", "Morcegos"],
  ];
  for (const [index, [, label]] of additionalEffects.entries()) {
    await page.getByRole("button", { name: "Adicionar efeito" }).click();
    await page.getByRole("menuitem", { name: new RegExp(label) }).click();
    await page
      .locator(`.stage-host[data-effect-count="${index + 3}"]`)
      .waitFor();
    await page.waitForTimeout(100);
    if (browserErrors.length > 0) {
      throw new Error(
        `Erro ao renderizar ${label}:\n${browserErrors.join("\n")}`,
      );
    }
    await page.getByRole("switch", { name: `Desativar ${label}` }).click();
  }
  await page.getByRole("button", { name: "Fechar efeitos visuais" }).click();

  await page.getByRole("button", { name: "Token (T)" }).click();
  const tokenStage = page.locator(".konvajs-content");
  const tokenBounds = await tokenStage.boundingBox();
  assert(tokenBounds, "A área da mesa não foi encontrada para criar o token.");
  const preciseTokenPlacement = { x: 813, y: 517 };
  const preciseTokenPoint = await worldPointOnScreen(
    page,
    preciseTokenPlacement,
  );
  await page.mouse.click(preciseTokenPoint.x, preciseTokenPoint.y);
  await page.getByRole("heading", { name: "Token 1" }).waitFor();
  const preciseTokenActual = {
    x: Number(await page.getByLabel("X", { exact: true }).inputValue()),
    y: Number(await page.getByLabel("Y", { exact: true }).inputValue()),
  };
  assert(
    Math.abs(preciseTokenActual.x - preciseTokenPlacement.x) <= 1 &&
      Math.abs(preciseTokenActual.y - preciseTokenPlacement.y) <= 1 &&
      preciseTokenActual.x % 50 !== 0 &&
      preciseTokenActual.y % 50 !== 0,
    `O token não manteve a coordenada exata de criação com o encaixe dos objetos ativo: esperado ${preciseTokenPlacement.x},${preciseTokenPlacement.y}; recebido ${preciseTokenActual.x},${preciseTokenActual.y}.`,
  );
  await assertPanelDoesNotCoverStage(page, ".inspector", "O inspetor");
  const selectedBounds = await tokenStage.boundingBox();
  assert(selectedBounds, "A mesa desapareceu ao selecionar o token.");
  assert(
    selectedBounds.width < tokenBounds.width &&
      Math.abs(selectedBounds.height - tokenBounds.height) < 1,
    "O inspetor não reservou uma coluna própria ao lado da mesa.",
  );
  await page.getByLabel("Nome", { exact: true }).fill("Investigador");
  await page
    .locator('input[type="file"][accept*="image/png"]')
    .nth(1)
    .setInputFiles({
      name: "token-animado.gif",
      mimeType: "image/gif",
      buffer: animatedGif,
    });
  await page.locator('.stage-host[data-animated-token-count="1"]').waitFor();
  await page.waitForFunction(
    () =>
      Number(
        document
          .querySelector(".stage-host")
          ?.getAttribute("data-animated-frame-version"),
      ) >= 3,
  );
  const firstGifState = await page.evaluate(() => {
    const host = document.querySelector(".stage-host");
    const container = document.querySelector(".konvajs-content");
    return {
      index: host?.getAttribute("data-animated-frame-index"),
      frame: Array.from(container?.querySelectorAll("canvas") ?? [])
        .map((canvas) => canvas.toDataURL("image/png"))
        .join("|"),
    };
  });
  const secondGifStateHandle = await page.waitForFunction((previousIndex) => {
    const host = document.querySelector(".stage-host");
    const index = host?.getAttribute("data-animated-frame-index");
    if (index === null || index === previousIndex) {
      return false;
    }
    const container = document.querySelector(".konvajs-content");
    return {
      index,
      frame: Array.from(container?.querySelectorAll("canvas") ?? [])
        .map((canvas) => canvas.toDataURL("image/png"))
        .join("|"),
    };
  }, firstGifState.index);
  const secondGifState = await secondGifStateHandle.jsonValue();
  assert(
    firstGifState.index !== secondGifState.index &&
      firstGifState.frame !== secondGifState.frame,
    `O GIF mudou do quadro ${firstGifState.index} para ${secondGifState.index}, mas o canvas Konva não acompanhou a animação.`,
  );
  const animatedVersionBeforeSelection = Number(
    await page
      .locator(".stage-host")
      .getAttribute("data-animated-frame-version"),
  );
  const backgroundPoint = await worldPointOnScreen(page, { x: 140, y: 140 });
  await page.mouse.click(backgroundPoint.x, backgroundPoint.y);
  await page
    .getByRole("heading", { name: "Investigador" })
    .waitFor({ state: "hidden" });
  const animatedTokenPoint = await worldPointOnScreen(page, { x: 800, y: 500 });
  await page.mouse.click(animatedTokenPoint.x, animatedTokenPoint.y);
  await page.getByRole("heading", { name: "Investigador" }).waitFor();
  const animatedVersionAfterSelection = Number(
    await page
      .locator(".stage-host")
      .getAttribute("data-animated-frame-version"),
  );
  assert(
    animatedVersionAfterSelection >= animatedVersionBeforeSelection,
    "Selecionar o token reiniciou o renderizador do GIF.",
  );
  await page.waitForFunction(
    (version) =>
      Number(
        document
          .querySelector(".stage-host")
          ?.getAttribute("data-animated-frame-version"),
      ) > version,
    animatedVersionAfterSelection,
    { timeout: 2_000 },
  );
  await page
    .locator('input[type="file"][accept*="image/png"]')
    .nth(1)
    .setInputFiles({
      name: "token-transparente.png",
      mimeType: "image/png",
      buffer: tokenPng,
    });
  await page.locator('.stage-host[data-animated-token-count="0"]').waitFor();
  await page.getByText("1/9", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Aplicar variante 1" }).waitFor();
  await page.getByLabel("Adicionar variante de token").setInputFiles({
    name: "variante-token.png",
    mimeType: "image/png",
    buffer: tokenVariantPng,
  });
  await page.getByText("2/9", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Aplicar variante 2" }).waitFor();
  const variantSources = await page
    .locator(".inspector .token-variant-preview img")
    .evaluateAll((images) => images.map((image) => image.getAttribute("src")));
  assert(
    variantSources.length === 2 && variantSources[0] !== variantSources[1],
    "A imagem inicial e a imagem adicional não foram salvas como variantes distintas.",
  );
  assert(
    (await page
      .locator(".inspector .token-preview img")
      .getAttribute("src")) === variantSources[0],
    "A primeira imagem não ficou associada à variante 1.",
  );
  await page.keyboard.press("2");
  await page.waitForFunction(
    (source) =>
      document
        .querySelector(".inspector .token-preview img")
        ?.getAttribute("src") === source,
    variantSources[1],
  );
  await page.keyboard.press("1");
  await page.waitForFunction(
    (source) =>
      document
        .querySelector(".inspector .token-preview img")
        ?.getAttribute("src") === source,
    variantSources[0],
  );
  const variantScreenshot = join(tmpdir(), "mester-tabletop-variants.png");
  await page.screenshot({ path: variantScreenshot, fullPage: true });
  await page.getByRole("button", { name: "Transparente" }).click();
  await page.getByRole("button", { name: "Horizontal" }).click();
  await page.locator(".inspector").getByRole("slider").first().fill("0.55");
  const inspectorScreenshot = join(tmpdir(), "mester-tabletop-inspector.png");
  await page.screenshot({ path: inspectorScreenshot, fullPage: true });

  await page
    .getByRole("button", { name: "Monitor dos jogadores", exact: true })
    .click();
  const playerMonitor = page.locator(".player-monitor");
  await playerMonitor.waitFor();
  await playerMonitor.locator(".stage-host").waitFor();
  const monitorPointerPoint = await worldPointOnScreen(page, {
    x: 300,
    y: 300,
  });
  await page.mouse.move(monitorPointerPoint.x, monitorPointerPoint.y);
  const monitorCursor = playerMonitor.locator(".player-monitor-cursor");
  assert(
    !(await monitorCursor.evaluate((cursor) =>
      cursor.classList.contains("is-visible"),
    )),
    "O monitor mostrou o cursor da mesa do mestre em vez do cursor da janela dos jogadores.",
  );
  assert(
    await playerMonitor.getByText("Prévia local", { exact: true }).isVisible(),
    "O monitor não informou que estava exibindo a prévia local.",
  );
  const playerPagePromise = page.context().waitForEvent("page");
  await playerMonitor
    .getByRole("button", { name: "Abrir tela dos jogadores" })
    .click();
  const playerPage = await playerPagePromise;
  playerPage.on("pageerror", (error) =>
    browserErrors.push(error.stack || error.message),
  );
  playerPage.on("console", (message) => {
    if (message.type() === "error") {
      browserErrors.push(message.text());
    }
  });
  await playerPage.waitForLoadState("networkidle");
  await playerPage.locator('.player-view[data-token-count="1"]').waitFor();
  await page.locator('.player-monitor[data-connected="true"]').waitFor();
  await playerMonitor.getByText("Ao vivo", { exact: true }).waitFor();
  const playerStageBounds = await playerPage
    .locator(".player-view > .stage-host")
    .boundingBox();
  assert(playerStageBounds, "A mesa dos jogadores não foi encontrada.");
  await playerPage.mouse.move(
    playerStageBounds.x + playerStageBounds.width * 0.34,
    playerStageBounds.y + playerStageBounds.height * 0.38,
  );
  await page.waitForFunction(
    () =>
      document
        .querySelector(".player-monitor-cursor")
        ?.classList.contains("is-visible") === true,
  );
  assert(
    (await monitorCursor.getAttribute("style"))?.includes("translate3d"),
    "O cursor da janela dos jogadores não foi posicionado dentro da miniatura.",
  );
  const playerMonitorScreenshot = join(
    tmpdir(),
    "mester-tabletop-player-monitor.png",
  );
  await page.screenshot({ path: playerMonitorScreenshot, fullPage: true });
  await playerMonitor
    .getByRole("button", { name: "Fechar monitor dos jogadores" })
    .click();
  await playerMonitor.waitFor({ state: "hidden" });
  await playerPage.locator('.stage-host[data-fit-mode="cover"]').waitFor();
  await playerPage.locator('.stage-host[data-effect-count="12"]').waitFor();
  await playerPage.locator(".pixi-effects-overlay canvas").waitFor();
  assert(
    (await playerPage.getByRole("button", { name: "Apresentar" }).count()) ===
      0,
    "A visão dos jogadores expôs controles do mestre.",
  );

  const playerPositionBefore = await playerPage
    .locator(".player-view")
    .getAttribute("data-visible-token-positions");
  const tokenPositionBefore = {
    x: await page.getByLabel("X", { exact: true }).inputValue(),
    y: await page.getByLabel("Y", { exact: true }).inputValue(),
  };
  const liveStageBounds = await tokenStage.boundingBox();
  assert(liveStageBounds, "A mesa não foi encontrada para mover o token.");
  const tokenDragPoint = await worldPointOnScreen(page, {
    x: Number(tokenPositionBefore.x),
    y: Number(tokenPositionBefore.y),
  });
  await page.mouse.move(tokenDragPoint.x, tokenDragPoint.y);
  await page.mouse.down();
  await page.waitForTimeout(50);
  assert(
    await page
      .locator(".app-shell")
      .evaluate((element) => element.classList.contains("has-side-panel")),
    "O token foi desmarcado ao pressioná-lo para iniciar o arraste.",
  );
  const preciseTokenDrag = { x: 947, y: 583 };
  const preciseTokenDragPoint = await worldPointOnScreen(
    page,
    preciseTokenDrag,
  );
  await page.mouse.move(preciseTokenDragPoint.x, preciseTokenDragPoint.y, {
    steps: 14,
  });
  await playerPage.waitForFunction(
    (before) =>
      document
        .querySelector(".player-view")
        ?.getAttribute("data-visible-token-positions") !== before,
    playerPositionBefore,
  );
  await page.mouse.up();
  await page.waitForFunction(({ x, y }) => {
    const fields = Array.from(
      document.querySelectorAll('.coordinate-row input[type="number"]'),
    );
    return fields.some((field, index) =>
      index === 0 ? field.value !== x : index === 1 ? field.value !== y : false,
    );
  }, tokenPositionBefore);
  const preciseTokenDragActual = {
    x: Number(await page.getByLabel("X", { exact: true }).inputValue()),
    y: Number(await page.getByLabel("Y", { exact: true }).inputValue()),
  };
  assert(
    Math.abs(preciseTokenDragActual.x - preciseTokenDrag.x) <= 1 &&
      Math.abs(preciseTokenDragActual.y - preciseTokenDrag.y) <= 1 &&
      preciseTokenDragActual.x % 50 !== 0 &&
      preciseTokenDragActual.y % 50 !== 0,
    `O token não manteve a coordenada exata depois do arraste: esperado ${preciseTokenDrag.x},${preciseTokenDrag.y}; recebido ${preciseTokenDragActual.x},${preciseTokenDragActual.y}.`,
  );

  const unselectedDragStart = {
    x: Number(await page.getByLabel("X", { exact: true }).inputValue()),
    y: Number(await page.getByLabel("Y", { exact: true }).inputValue()),
  };
  await page.getByRole("button", { name: "Fechar propriedades" }).click();
  const unselectedPlayerPositionBefore = await playerPage
    .locator(".player-view")
    .getAttribute("data-visible-token-positions");
  const unselectedDragPoint = await worldPointOnScreen(
    page,
    unselectedDragStart,
  );
  await page.mouse.move(unselectedDragPoint.x, unselectedDragPoint.y);
  await page.mouse.down();
  await page.mouse.move(
    unselectedDragPoint.x + 48,
    unselectedDragPoint.y + 36,
    { steps: 10 },
  );
  await page.mouse.up();
  await playerPage.waitForFunction(
    (before) =>
      document
        .querySelector(".player-view")
        ?.getAttribute("data-visible-token-positions") !== before,
    unselectedPlayerPositionBefore,
  );
  assert(
    !(await page
      .locator(".app-shell")
      .evaluate((element) => element.classList.contains("has-side-panel"))),
    "Mover um token não selecionado abriu o inspetor de propriedades.",
  );
  assert(
    (await page.getByRole("heading", { name: "Investigador" }).count()) === 0,
    "Mover um token não selecionado selecionou o token para edição.",
  );

  await page.mouse.click(
    unselectedDragPoint.x + 48,
    unselectedDragPoint.y + 36,
  );
  await page.getByRole("heading", { name: "Investigador" }).waitFor();
  await assertPanelDoesNotCoverStage(page, ".inspector", "O inspetor");

  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await page
    .getByRole("button", { name: "Retirar da tela", exact: true })
    .click();
  await playerPage.locator('.player-view[data-token-count="0"]').waitFor();
  await page.getByRole("heading", { name: "Biblioteca" }).waitFor();
  await page
    .locator(".library-card-select")
    .filter({ hasText: "Investigador" })
    .click();
  const libraryEditor = page.locator(
    '.library-editor[aria-label="Editar token salvo"]',
  );
  await libraryEditor.waitFor();
  await libraryEditor
    .getByRole("button", { name: "Aplicar variante 1" })
    .waitFor();
  await libraryEditor
    .getByRole("button", { name: "Aplicar variante 2" })
    .waitFor();
  const libraryVariantChooserPromise = page.waitForEvent("filechooser");
  await libraryEditor
    .getByRole("button", {
      name: "Adicionar variante de imagem à biblioteca",
    })
    .click();
  const libraryVariantChooser = await libraryVariantChooserPromise;
  await libraryVariantChooser.setFiles({
    name: "variante-biblioteca.gif",
    mimeType: "image/gif",
    buffer: animatedGif,
  });
  await libraryEditor
    .getByRole("button", { name: "Aplicar variante 3" })
    .waitFor();
  const libraryVariantSources = await libraryEditor
    .locator(".token-variant-preview img")
    .evaluateAll((images) => images.map((image) => image.getAttribute("src")));
  assert(
    libraryVariantSources.length === 3 &&
      JSON.stringify(libraryVariantSources.slice(0, 2)) ===
        JSON.stringify(variantSources),
    "A biblioteca não preservou nem permitiu ampliar as variantes do token guardado.",
  );
  await page
    .getByRole("button", { name: "Colocar na mesa", exact: true })
    .click();
  await playerPage.locator('.player-view[data-token-count="1"]').waitFor();
  await page.getByRole("heading", { name: "Investigador" }).waitFor();
  await page.getByRole("button", { name: "Aplicar variante 3" }).waitFor();
  await page
    .getByRole("button", { name: "Trazer para frente", exact: true })
    .waitFor();

  await page.getByRole("button", { name: "Duplicar", exact: true }).click();
  await playerPage.locator('.player-view[data-token-count="2"]').waitFor();
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await playerPage.locator('.player-view[data-token-count="1"]').waitFor();

  await page.getByRole("button", { name: "Objeto (O)" }).click();
  const objectPlacementPoint = await worldPointOnScreen(page, {
    x: 1_150,
    y: 720,
  });
  await dropImageAt(page, objectPlacementPoint, {
    name: "Porta.png",
    mimeType: "image/png",
    buffer: tokenPng,
  });
  await page.getByRole("heading", { name: "Porta" }).waitFor();
  await playerPage
    .locator(
      '.player-view[data-object-count="1"][data-visible-object-count="1"]',
    )
    .waitFor();
  await page.getByLabel("Nome da instância").fill("Porta secreta");
  await page.getByLabel("Largura do objeto").fill("160");
  const stageHostWithStack = page.locator(".canvas-area > .stage-host");
  const stackBefore = await stageHostWithStack.getAttribute("data-stack-order");
  assert(
    stackBefore?.startsWith("object:") && stackBefore.includes(",token:"),
    `O objeto novo não começou atrás do token: ${stackBefore}.`,
  );
  await page
    .getByRole("button", { name: "Trazer para frente", exact: true })
    .click();
  await page.waitForFunction(
    (before) =>
      document
        .querySelector(".canvas-area > .stage-host")
        ?.getAttribute("data-stack-order") !== before,
    stackBefore,
  );
  const stackAfter = await stageHostWithStack.getAttribute("data-stack-order");
  assert(
    stackAfter?.startsWith("token:") && stackAfter.includes(",object:"),
    `O objeto não avançou sobre o token: ${stackAfter}.`,
  );

  const objectPositionBefore = await playerPage
    .locator(".player-view")
    .getAttribute("data-visible-object-positions");
  const objectDragStart = {
    x: Number(await page.getByLabel("X do objeto").inputValue()),
    y: Number(await page.getByLabel("Y do objeto").inputValue()),
  };
  const objectDragPoint = await worldPointOnScreen(page, objectDragStart);
  await page.mouse.move(objectDragPoint.x, objectDragPoint.y);
  await page.mouse.down();
  await page.mouse.move(objectDragPoint.x - 75, objectDragPoint.y - 45, {
    steps: 10,
  });
  await playerPage.waitForFunction(
    (before) =>
      document
        .querySelector(".player-view")
        ?.getAttribute("data-visible-object-positions") !== before,
    objectPositionBefore,
  );
  await page.mouse.up();

  await page.getByRole("switch", { name: "Visível na apresentação" }).click();
  await playerPage
    .locator('.player-view[data-visible-object-count="0"]')
    .waitFor();
  await page.getByRole("switch", { name: "Visível na apresentação" }).click();
  await playerPage
    .locator('.player-view[data-visible-object-count="1"]')
    .waitFor();
  await page.getByRole("button", { name: "Objetos", exact: true }).click();
  await page.getByRole("heading", { name: "Biblioteca" }).waitFor();
  await page.getByRole("button", { name: "Editar Porta" }).waitFor();
  await page
    .getByRole("button", { name: "Fechar biblioteca de objetos" })
    .click();

  await page.getByRole("button", { name: "Adicionar cena" }).click();
  await playerPage.locator('.player-view[data-token-count="0"]').waitFor();
  await playerPage.locator('.player-view[data-object-count="0"]').waitFor();
  await page.getByRole("tab", { name: "Cena 2", exact: true }).dblclick();
  await page.getByLabel("Nome da cena 2").fill("Masmorra");
  await page.getByLabel("Nome da cena 2").press("Enter");
  await page.getByRole("button", { name: "Biblioteca", exact: true }).click();
  await page
    .getByRole("button", { name: "Colocar Investigador na mesa" })
    .click();
  await playerPage.locator('.player-view[data-token-count="1"]').waitFor();
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await playerPage.locator('.player-view[data-token-count="0"]').waitFor();
  await page.getByRole("tab", { name: "Cena 1", exact: true }).click();
  await playerPage.locator('.player-view[data-token-count="1"]').waitFor();
  await playerPage.locator('.player-view[data-object-count="1"]').waitFor();
  await page.getByRole("tab", { name: "Cena 1", exact: true }).waitFor();
  const playerScreenshot = join(tmpdir(), "mester-tabletop-players.png");
  await playerPage.screenshot({ path: playerScreenshot, fullPage: true });

  const stageHost = page.locator(".stage-host");
  const viewportBeforeRightPan =
    await stageHost.getAttribute("data-viewport-x");
  const panBounds = await stageHost.boundingBox();
  assert(panBounds, "A mesa não foi encontrada para o pan com botão direito.");
  await page.mouse.move(panBounds.x + 180, panBounds.y + 160);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(panBounds.x + 270, panBounds.y + 215, { steps: 8 });
  await page.mouse.up({ button: "right" });
  await page.waitForFunction(
    (before) =>
      document.querySelector(".stage-host")?.getAttribute("data-viewport-x") !==
      before,
    viewportBeforeRightPan,
  );

  await page.getByRole("button", { name: "Trena (M)" }).click();
  const measureBounds = await stageHost.boundingBox();
  assert(measureBounds, "A mesa não foi encontrada para a trena.");
  await page.mouse.move(
    measureBounds.x + measureBounds.width * 0.35,
    measureBounds.y + measureBounds.height * 0.38,
  );
  await page.mouse.down();
  await page.mouse.move(
    measureBounds.x + measureBounds.width * 0.6,
    measureBounds.y + measureBounds.height * 0.56,
    { steps: 8 },
  );
  await page.mouse.up();
  assert(
    (await stageHost.getAttribute("data-measurement"))?.endsWith(" m"),
    "A trena não produziu uma medição.",
  );
  await playerPage.waitForFunction(() =>
    document
      .querySelector(".stage-host")
      ?.getAttribute("data-measurement")
      ?.endsWith(" m"),
  );

  await page.getByRole("button", { name: "Medir área (A)" }).click();
  await page.mouse.move(
    measureBounds.x + measureBounds.width * 0.3,
    measureBounds.y + measureBounds.height * 0.32,
  );
  await page.mouse.down();
  await page.mouse.move(
    measureBounds.x + measureBounds.width * 0.48,
    measureBounds.y + measureBounds.height * 0.5,
    { steps: 8 },
  );
  await page.mouse.up();
  assert(
    (await stageHost.getAttribute("data-measurement"))?.includes("m²"),
    "A ferramenta de área não produziu uma medição.",
  );
  await playerPage.locator('.stage-host[data-measurement*="m²"]').waitFor();

  await page.getByRole("button", { name: "Ocultar (F)" }).click();
  await page.getByRole("button", { name: "Retângulo" }).click();
  await page
    .locator('.stage-host[data-tool="fog-hide"][data-fog-shape="rectangle"]')
    .waitFor();
  const stage = page.locator(".konvajs-content");
  await stage.waitFor();
  const bounds = await stage.boundingBox();
  assert(bounds, "A área da mesa não foi encontrada.");
  const rectangle = await visibleWorldGesture(page, 0);
  const rectangleTargets = await inspectGestureTargets(page, rectangle);
  assert(
    rectangleTargets.startTarget.insideStage &&
      rectangleTargets.endTarget.insideStage,
    `O menu flutuante bloqueou o gesto retangular: ${JSON.stringify(rectangleTargets)}.`,
  );
  await page.keyboard.down("Shift");
  await page.mouse.move(rectangle.start.x, rectangle.start.y);
  await page.mouse.down();
  await page.mouse.move(rectangle.end.x, rectangle.end.y, { steps: 12 });
  await playerPage
    .locator('.stage-host[data-fog-preview="rectangle"]')
    .waitFor();
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await page.waitForTimeout(250);
  assert(
    (await page
      .locator(".stage-host")
      .getAttribute("data-fog-stroke-count")) === "1",
    `A névoa retangular não foi criada: ${JSON.stringify(rectangleTargets)}.`,
  );

  await page.getByRole("button", { name: "Revelar (R)" }).click();
  await page.getByRole("button", { name: "Círculo" }).click();
  await page
    .locator('.stage-host[data-tool="fog-reveal"][data-fog-shape="ellipse"]')
    .waitFor();
  const ellipse = await visibleWorldGesture(page, 0.15);
  const ellipseTargets = await inspectGestureTargets(page, ellipse);
  assert(
    ellipseTargets.startTarget.insideStage &&
      ellipseTargets.endTarget.insideStage,
    `O menu flutuante bloqueou o gesto elíptico: ${JSON.stringify(ellipseTargets)}.`,
  );
  await page.mouse.move(ellipse.start.x, ellipse.start.y);
  await page.mouse.down();
  await page.mouse.move(ellipse.end.x, ellipse.end.y, { steps: 8 });
  await playerPage.locator('.stage-host[data-fog-preview="ellipse"]').waitFor();
  await page.mouse.up();
  await page.waitForTimeout(250);
  assert(
    (await page
      .locator(".stage-host")
      .getAttribute("data-fog-stroke-count")) === "2",
    `A névoa elíptica não foi criada: ${JSON.stringify(ellipseTargets)}.`,
  );
  await playerPage.close();
  await page.waitForTimeout(700);

  const saved = await page.evaluate(
    () =>
      new Promise((resolvePromise, rejectPromise) => {
        const request = indexedDB.open("things-of-the-mester");
        request.onerror = () => rejectPromise(request.error);
        request.onsuccess = async () => {
          const database = request.result;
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
              resolvePromise(null);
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
            resolvePromise(
              activeScene
                ? {
                    ...header,
                    ...activeScene,
                    scenes,
                    tokenLibrary: libraries?.tokenLibrary ?? [],
                    objectLibrary: libraries?.objectLibrary ?? [],
                  }
                : null,
            );
          } catch (error) {
            rejectPromise(error);
          }
        };
      }),
  );

  assert(saved?.version === 2, "A mesa não foi migrada para a versão 2.");
  assert(saved?.tokens?.length === 1, "O token não foi persistido.");
  assert(saved?.objects?.length === 1, "O objeto não foi persistido.");
  assert(saved?.scenes?.length === 2, "As cenas não foram persistidas.");
  assert(
    saved?.scenes?.[1]?.name === "Masmorra" &&
      saved?.scenes?.[1]?.tokens?.length === 0 &&
      saved?.scenes?.[1]?.objects?.length === 0,
    "O conteúdo independente da segunda cena não foi persistido.",
  );
  assert(
    saved?.activeSceneId === saved?.scenes?.[0]?.id,
    "A cena ativa não foi persistida.",
  );
  assert(
    saved?.tokenLibrary?.length === 1 &&
      saved?.tokenLibrary?.[0]?.name === "Investigador",
    "A biblioteca de tokens não foi persistida.",
  );
  assert(
    saved?.tokenLibrary?.[0]?.variants?.length === 3 &&
      saved.tokenLibrary[0].variants[0] ===
        saved.tokenLibrary[0].imageDataUrl &&
      new Set(saved.tokenLibrary[0].variants).size === 3,
    "As variantes do token não foram persistidas na biblioteca na ordem correta.",
  );
  assert(
    saved?.tokens?.[0]?.libraryId === saved?.tokenLibrary?.[0]?.id,
    "A ligação do token com a biblioteca não foi persistida.",
  );
  assert(
    JSON.stringify(saved?.tokens?.[0]?.variants) ===
      JSON.stringify(saved?.tokenLibrary?.[0]?.variants),
    "As variantes do token recolocado divergem da biblioteca.",
  );
  assert(
    saved?.objectLibrary?.length === 1 &&
      saved.objects[0]?.libraryId === saved.objectLibrary[0]?.id,
    "A biblioteca ou a ligação do objeto não foi persistida.",
  );
  assert(
    saved?.objects?.[0]?.name === "Porta secreta" &&
      saved.objects[0]?.width === 160 &&
      Number.isFinite(saved.objects[0]?.stackOrder) &&
      saved.objects[0].stackOrder > saved.tokens[0]?.stackOrder &&
      saved.objects[0]?.visible === true,
    "As propriedades editadas do objeto não foram persistidas.",
  );
  assert(
    saved?.grid?.metersPerCell === 1.5,
    "A escala métrica da cena não foi persistida.",
  );
  assert(
    saved?.effects?.length === 12 &&
      saved.effects.some(
        (effect) => effect.type === "rain" && effect.color === "#4f87c9",
      ) &&
      saved.effects.some(
        (effect) =>
          effect.type === "fire" &&
          Number.isFinite(effect.position?.x) &&
          Number.isFinite(effect.position?.y),
      ) &&
      additionalEffects.every(([type]) =>
        saved.effects.some((effect) => effect.type === type),
      ),
    "Os efeitos visuais não foram persistidos ou posicionados.",
  );
  assert(
    saved?.tokens?.[0]?.name === "Investigador",
    "A edição do token não foi persistida.",
  );
  assert(
    saved?.tokens?.[0]?.frame === "none",
    "O fundo transparente do token não foi persistido.",
  );
  assert(
    saved?.tokens?.[0]?.mirrorX === true,
    "O espelhamento do token não foi persistido.",
  );
  assert(
    saved?.tokens?.[0]?.opacity === 0.55,
    "A opacidade do token não foi persistida.",
  );
  assert(
    Number.isFinite(saved?.tokens?.[0]?.x) &&
      Number.isFinite(saved?.tokens?.[0]?.y) &&
      saved.tokens[0].x >= 0 &&
      saved.tokens[0].x <= saved.world.width &&
      saved.tokens[0].y >= 0 &&
      saved.tokens[0].y <= saved.world.height,
    "A posição persistida do token é inválida.",
  );
  assert(
    saved?.background?.imageName === "mapa-teste.png",
    "O fundo enviado não foi persistido.",
  );
  assert(
    saved?.fog?.strokes?.some((stroke) => stroke.shape === "rectangle"),
    "A área retangular oculta não foi persistida.",
  );
  assert(
    saved?.fog?.strokes?.some((stroke) => stroke.shape === "ellipse"),
    "A área circular revelada não foi persistida.",
  );

  await page.reload({ waitUntil: "networkidle" });
  await page.locator('.stage-host[data-token-count="1"]').waitFor();
  const reloadedTokenPoint = await worldPointOnScreen(page, {
    x: saved.tokens[0].x,
    y: saved.tokens[0].y,
  });
  await page.mouse.click(reloadedTokenPoint.x, reloadedTokenPoint.y);
  await page.getByRole("heading", { name: "Investigador" }).waitFor();
  await page.getByRole("button", { name: "Aplicar variante 1" }).waitFor();
  await page.getByRole("button", { name: "Aplicar variante 3" }).waitFor();
  await page.getByRole("button", { name: "Fechar propriedades" }).click();

  await stageHost.focus();
  await stageHost.press("Tab");
  await page.waitForFunction(
    () => Boolean(document.querySelector(".stage-host")?.getAttribute("data-keyboard-selected")),
  );
  const keyboardPositionBefore = await stageHost.getAttribute("data-keyboard-position");
  await stageHost.press("ArrowRight");
  await page.waitForFunction(
    (before) =>
      document.querySelector(".stage-host")?.getAttribute("data-keyboard-position") !== before,
    keyboardPositionBefore,
  );
  await stageHost.press("Escape");
  assert(
    (await stageHost.getAttribute("data-keyboard-selected")) === "",
    "O Escape não encerrou a seleção por teclado no canvas.",
  );

  await page.getByRole("button", { name: "Mais opções" }).click();
  const menuScreenshot = join(tmpdir(), "mester-tabletop-menu.png");
  await page.screenshot({ path: menuScreenshot, fullPage: true });
  await page.getByRole("menuitem", { name: /Nova mesa vazia/ }).click();
  await page.getByRole("alertdialog").waitFor();
  const dialogScreenshot = join(tmpdir(), "mester-tabletop-dialog.png");
  await page.screenshot({ path: dialogScreenshot, fullPage: true });
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("alertdialog").waitFor({ state: "hidden" });
  await assertStageReceivesPointer(page);
  await page.getByRole("button", { name: "Apresentar" }).click();
  await page.getByRole("button", { name: /Sair da apresentação/ }).waitFor();
  await page.getByRole("button", { name: /Sair da apresentação/ }).click();
  await page.getByRole("button", { name: "Apresentar" }).waitFor();

  const desktopScreenshot = join(tmpdir(), "mester-tabletop-desktop.png");
  await page.screenshot({ path: desktopScreenshot, fullPage: true });

  for (const viewport of [
    { width: 1024, height: 768, label: "tablet em paisagem" },
    { width: 768, height: 1024, label: "tablet em retrato" },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator('.stage-host[data-token-count="1"]').waitFor();
    const tabletTokenPoint = await worldPointOnScreen(page, {
      x: saved.tokens[0].x + 1,
      y: saved.tokens[0].y,
    });
    await page.mouse.click(tabletTokenPoint.x, tabletTokenPoint.y);
    await page.getByRole("heading", { name: "Investigador" }).waitFor();
    await assertPanelDoesNotCoverStage(
      page,
      ".editor-right-rail",
      `O painel no ${viewport.label}`,
    );
    await page.getByRole("button", { name: "Fechar propriedades" }).click();
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: "networkidle" });
  await page.locator('.stage-host[data-token-count="1"]').waitFor();
  const mobileTokenPoint = await worldPointOnScreen(page, {
    x: saved.tokens[0].x,
    y: saved.tokens[0].y,
  });
  await page.mouse.click(mobileTokenPoint.x, mobileTokenPoint.y);
  await page.getByRole("heading", { name: "Investigador" }).waitFor();
  await assertPanelDoesNotCoverStage(page, ".inspector", "O inspetor móvel");
  await page.getByRole("button", { name: "Fechar propriedades" }).click();
  const mobileScreenshot = join(tmpdir(), "mester-tabletop-mobile.png");
  await page.screenshot({ path: mobileScreenshot, fullPage: true });

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.evaluate(
    () =>
      new Promise((resolvePromise, rejectPromise) => {
        const request = indexedDB.open("things-of-the-mester");
        request.onerror = () => rejectPromise(request.error);
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction(
            "tabletop-libraries",
            "readwrite",
          );
          const store = transaction.objectStore("tabletop-libraries");
          const read = store.get("active");
          read.onerror = () => rejectPromise(read.error);
          read.onsuccess = () => {
            const libraries = read.result;
            const template = libraries.tokenLibrary[0];
            libraries.tokenLibrary = Array.from(
              { length: 1_000 },
              (_, index) => ({
                ...template,
                id: `virtual-token-${index}`,
                name: `Criatura ${String(index + 1).padStart(4, "0")}`,
                imageDataUrl: null,
                variants: [],
              }),
            );
            store.put(libraries, "active");
          };
          transaction.oncomplete = () => resolvePromise(undefined);
          transaction.onerror = () => rejectPromise(transaction.error);
          transaction.onabort = () => rejectPromise(transaction.error);
        };
      }),
  );
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Biblioteca", exact: true }).click();
  await assertPanelDoesNotCoverStage(page, ".library-panel", "A biblioteca");
  await page
    .locator('.library-grid-virtual[data-total-count="1000"]')
    .waitFor();
  const mountedLibraryCards = await page.locator(".library-card").count();
  assert(
    mountedLibraryCards > 0 && mountedLibraryCards < 50,
    `A biblioteca densa montou ${mountedLibraryCards} cartões; a virtualização não está limitando o DOM.`,
  );
  const libraryViewport = page
    .locator(".library-panel")
    .locator('[data-slot="scroll-area-viewport"]');
  await libraryViewport.evaluate((element) => {
    const virtualGrid = element.querySelector(".library-grid-virtual");
    const gridHeight = virtualGrid?.getBoundingClientRect().height ?? 0;
    element.scrollTop = Math.max(0, gridHeight - element.clientHeight);
  });
  await page.locator('[data-token-id="virtual-token-999"]').waitFor();
  const denseLibraryScreenshot = join(
    tmpdir(),
    "mester-tabletop-dense-library.png",
  );
  await page.screenshot({ path: denseLibraryScreenshot, fullPage: true });
  await page
    .locator('[data-token-id="virtual-token-999"] .library-card-select')
    .click();
  await page.locator(".library-editor").waitFor();
  assert(
    (await page.getByRole("searchbox").count()) === 0,
    "A busca permaneceu aberta no modo de edição da biblioteca.",
  );
  assert(
    (await page.getByLabel("Nome", { exact: true }).inputValue()) ===
      "Criatura 1000",
    "O último item virtualizado não foi aberto para edição.",
  );
  const denseLibraryEditorScreenshot = join(
    tmpdir(),
    "mester-tabletop-dense-library-editor.png",
  );
  await page.screenshot({
    path: denseLibraryEditorScreenshot,
    fullPage: true,
  });

  assert(
    browserErrors.length === 0,
    `Erros no navegador:\n${browserErrors.join("\n")}`,
  );
} finally {
  await browser?.close();
  server.kill();
}
