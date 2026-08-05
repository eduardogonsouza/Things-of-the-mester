import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = 4175;
const url = `http://127.0.0.1:${port}`;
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
  return page.locator(".stage-host").evaluate((stage, worldPoint) => {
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
      // The development server is still starting.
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

  await page.goto(url, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Comece pelo mapa" }).waitFor();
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

    return {
      map: await toBytes(map),
      token: await toBytes(token),
    };
  });
  const mapPng = Buffer.from(fixtureImages.map);
  const tokenPng = Buffer.from(fixtureImages.token);
  await page
    .locator('input[type="file"][accept*="image/png"]')
    .first()
    .setInputFiles({
      name: "mapa-teste.png",
      mimeType: "image/png",
      buffer: mapPng,
    });
  await page.getByRole("heading", { name: "Fundo da mesa" }).waitFor();
  await page.getByRole("button", { name: "Fechar configurações" }).click();

  await page.getByRole("button", { name: "Efeitos", exact: true }).click();
  await page.getByRole("heading", { name: "Efeitos visuais" }).waitFor();
  await assertPanelDoesNotCoverStage(page, ".effects-panel", "O painel de efeitos");
  await page.getByRole("button", { name: "Adicionar efeito" }).click();
  await page.getByRole("menuitem", { name: /Chuva/ }).click();
  await page.locator('.stage-host[data-effect-count="1"]').waitFor();
  await page.locator(".pixi-effects-overlay canvas").waitFor();
  assert(
    (await page.locator(".pixi-effects-overlay").evaluate(
      (overlay) => getComputedStyle(overlay).pointerEvents,
    )) === "none",
    "O overlay Pixi está interceptando eventos de ponteiro.",
  );
  await page.getByRole("switch", { name: "Desativar Chuva" }).click();
  await page.waitForTimeout(250);
  if (browserErrors.length > 0) {
    throw new Error(
      `Erros ao desativar efeito:\n${browserErrors.join("\n")}`,
    );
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
  assert(effectStageBounds, "A mesa não foi encontrada para posicionar o efeito.");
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
  await page.mouse.click(
    tokenBounds.x + tokenBounds.width / 2,
    tokenBounds.y + tokenBounds.height / 2,
  );
  await page.getByRole("heading", { name: "Token 1" }).waitFor();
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
      name: "token-transparente.png",
      mimeType: "image/png",
      buffer: tokenPng,
    });
  await page.getByLabel("Adicionar variante de token").setInputFiles({
    name: "variante-token.png",
    mimeType: "image/png",
    buffer: tokenPng,
  });
  await page.getByRole("button", { name: "Aplicar variante 1" }).waitFor();
  const variantScreenshot = join(tmpdir(), "mester-tabletop-variants.png");
  await page.screenshot({ path: variantScreenshot, fullPage: true });
  await page.getByRole("button", { name: "Transparente" }).click();
  await page.getByRole("button", { name: "Horizontal" }).click();
  await page.locator(".inspector").getByRole("slider").first().fill("0.55");
  const inspectorScreenshot = join(tmpdir(), "mester-tabletop-inspector.png");
  await page.screenshot({ path: inspectorScreenshot, fullPage: true });

  const playerPagePromise = page.context().waitForEvent("page");
  await page.getByRole("button", { name: "Jogadores", exact: true }).click();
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
  await page.mouse.move(tokenDragPoint.x + 110, tokenDragPoint.y + 65, {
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

  const unselectedDragStart = {
    x: Number(await page.getByLabel("X", { exact: true }).inputValue()),
    y: Number(await page.getByLabel("Y", { exact: true }).inputValue()),
  };
  await page.getByRole("button", { name: "Fechar propriedades" }).click();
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
  await page.getByRole("heading", { name: "Investigador" }).waitFor();
  await page.waitForFunction(({ x, y }) => {
    const fields = Array.from(
      document.querySelectorAll('.coordinate-row input[type="number"]'),
    );
    return fields[0]?.value !== String(x) || fields[1]?.value !== String(y);
  }, unselectedDragStart);
  await assertPanelDoesNotCoverStage(page, ".inspector", "O inspetor");

  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await page
    .getByRole("button", { name: "Retirar da tela", exact: true })
    .click();
  await playerPage.locator('.player-view[data-token-count="0"]').waitFor();
  await page.getByRole("heading", { name: "Biblioteca" }).waitFor();
  await page
    .getByRole("button", { name: "Colocar Investigador na mesa" })
    .click();
  await playerPage.locator('.player-view[data-token-count="1"]').waitFor();
  await page.getByRole("heading", { name: "Investigador" }).waitFor();

  await page.getByRole("button", { name: "Duplicar", exact: true }).click();
  await playerPage.locator('.player-view[data-token-count="2"]').waitFor();
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await playerPage.locator('.player-view[data-token-count="1"]').waitFor();

  await page.getByRole("button", { name: "Adicionar cena" }).click();
  await playerPage.locator('.player-view[data-token-count="0"]').waitFor();
  await page.getByLabel("Nome da cena 2").fill("Masmorra");
  await page.getByRole("button", { name: "Biblioteca", exact: true }).click();
  await page
    .getByRole("button", { name: "Colocar Investigador na mesa" })
    .click();
  await playerPage.locator('.player-view[data-token-count="1"]').waitFor();
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await playerPage.locator('.player-view[data-token-count="0"]').waitFor();
  await page.getByRole("button", { name: "Cena 1", exact: true }).click();
  await playerPage.locator('.player-view[data-token-count="1"]').waitFor();
  await page.getByLabel("Nome da cena 1").waitFor();
  const playerScreenshot = join(tmpdir(), "mester-tabletop-players.png");
  await playerPage.screenshot({ path: playerScreenshot, fullPage: true });
  await playerPage.close();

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

  await page.getByRole("button", { name: "Ocultar (F)" }).click();
  await page.getByRole("button", { name: "Retângulo" }).click();
  const stage = page.locator(".konvajs-content");
  await stage.waitFor();
  const bounds = await stage.boundingBox();
  assert(bounds, "A área da mesa não foi encontrada.");
  await page.keyboard.down("Shift");
  await page.mouse.move(
    bounds.x + bounds.width * 0.46,
    bounds.y + bounds.height * 0.48,
  );
  await page.mouse.down();
  await page.mouse.move(
    bounds.x + bounds.width * 0.58,
    bounds.y + bounds.height * 0.6,
    { steps: 12 },
  );
  await page.mouse.up();
  await page.keyboard.up("Shift");

  await page.getByRole("button", { name: "Revelar (R)" }).click();
  await page.getByRole("button", { name: "Círculo" }).click();
  await page.mouse.move(
    bounds.x + bounds.width * 0.51,
    bounds.y + bounds.height * 0.51,
  );
  await page.mouse.down();
  await page.mouse.move(
    bounds.x + bounds.width * 0.56,
    bounds.y + bounds.height * 0.6,
    { steps: 8 },
  );
  await page.mouse.up();
  await page.waitForTimeout(700);

  const saved = await page.evaluate(
    () =>
      new Promise((resolvePromise, rejectPromise) => {
        const request = indexedDB.open("things-of-the-mester", 1);
        request.onerror = () => rejectPromise(request.error);
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction(
            "tabletop-documents",
            "readonly",
          );
          const read = transaction
            .objectStore("tabletop-documents")
            .get("active");
          read.onerror = () => rejectPromise(read.error);
          read.onsuccess = () => resolvePromise(read.result);
        };
      }),
  );

  assert(saved?.tokens?.length === 1, "O token não foi persistido.");
  assert(saved?.scenes?.length === 2, "As cenas não foram persistidas.");
  assert(
    saved?.scenes?.[1]?.name === "Masmorra" &&
      saved?.scenes?.[1]?.tokens?.length === 0,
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
    saved?.tokens?.[0]?.libraryId === saved?.tokenLibrary?.[0]?.id,
    "A ligação do token com a biblioteca não foi persistida.",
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
        const request = indexedDB.open("things-of-the-mester", 1);
        request.onerror = () => rejectPromise(request.error);
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction(
            "tabletop-documents",
            "readwrite",
          );
          const store = transaction.objectStore("tabletop-documents");
          const read = store.get("active");
          read.onerror = () => rejectPromise(read.error);
          read.onsuccess = () => {
            const document = read.result;
            const template = document.tokenLibrary[0];
            document.tokenLibrary = Array.from(
              { length: 1_000 },
              (_, index) => ({
                ...template,
                id: `virtual-token-${index}`,
                name: `Criatura ${String(index + 1).padStart(4, "0")}`,
                imageDataUrl: null,
                variants: [],
              }),
            );
            store.put(document, "active");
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

  console.log(
    JSON.stringify(
      {
        ok: true,
        emptyScreenshot,
        variantScreenshot,
        inspectorScreenshot,
        playerScreenshot,
        menuScreenshot,
        dialogScreenshot,
        desktopScreenshot,
        mobileScreenshot,
        denseLibraryScreenshot,
        denseLibraryEditorScreenshot,
        mountedLibraryCards,
        checks: [
          "render",
          "background upload",
          "token image variants",
          "token transparency and mirroring",
          "Pixi effects overlay and pointer passthrough",
          "effect enable and disable switch",
          "deferred effect color commit",
          "ten additional Pixi effect renderers",
          "positioned effects and live player sync",
          "scene tabs and isolated content",
          "reusable token library",
          "live token dragging",
          "dragging selected and unselected tokens",
          "non-overlapping inspector and library panels",
          "live player window",
          "player view cover",
          "right-button pan",
          "distance and area measurement",
          "rectangle and ellipse fog",
          "shadcn menu and confirmation dialog",
          "IndexedDB",
          "reload",
          "presentation",
          "responsive",
          "virtualized library with 1000 items",
          "direct editing from a virtualized item",
        ],
      },
      null,
      2,
    ),
  );
} finally {
  await browser?.close();
  server.kill();
}
