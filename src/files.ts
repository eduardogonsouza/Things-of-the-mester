import {
  blobToDataUrl,
  prepareImageBlob,
  selectImageBlob,
  type ImageDimensions,
} from "./assets/imagePipeline";
import {
  getLocalImageAssetBlob,
  localAssetMimeTypeFromUri,
  registerLocalImageAsset,
  rememberLocalImageSource,
  type LocalImageAsset,
} from "./assets/localAssetRegistry";

export const MAX_IMAGE_FILE_SIZE_MB = 50;
export const MAX_IMAGE_FILE_SIZE = MAX_IMAGE_FILE_SIZE_MB * 1024 * 1024;

export const SUPPORTED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;

export function isGifImageSource(
  source: string | null | undefined,
): boolean {
  return (
    typeof source === "string" &&
    (/^data:image\/gif(?:[;,])/i.test(source) ||
      localAssetMimeTypeFromUri(source)?.toLowerCase() === "image/gif")
  );
}

type ImageFileMetadata = Pick<File, "size" | "type">;

export function validateImageFile(file: ImageFileMetadata): void {
  const normalizedType = file.type.trim().toLowerCase();

  if (
    !SUPPORTED_IMAGE_TYPES.includes(
      normalizedType as (typeof SUPPORTED_IMAGE_TYPES)[number],
    )
  ) {
    throw new Error("Use uma imagem PNG, JPEG, WebP ou GIF.");
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    throw new Error("O arquivo de imagem está vazio ou é inválido.");
  }

  if (file.size > MAX_IMAGE_FILE_SIZE) {
    throw new Error(
      `A imagem deve ter no máximo ${MAX_IMAGE_FILE_SIZE_MB} MB.`,
    );
  }
}

export interface ReadImageFileResult {
  dataUrl: string;
  dimensions: ImageDimensions;
  asset: LocalImageAsset | null;
}

export interface ReadImageFileOptions {
  renderMaxEdge?: number;
  registerAsset?: boolean;
}

async function prepareImageFile(
  file: File,
  options: ReadImageFileOptions = {},
): Promise<ReadImageFileResult> {
  validateImageFile(file);
  if (options.registerAsset !== false) {
    try {
      const asset = await registerLocalImageAsset(file);
      const selectedBlob =
        (await getLocalImageAssetBlob(
          asset.id,
          options.renderMaxEdge ?? 4_096,
        )) ?? file;
      await rememberLocalImageSource(selectedBlob, asset.id);
      return {
        dataUrl: await blobToDataUrl(selectedBlob),
        dimensions: asset.metadata,
        asset,
      };
    } catch {
    }
  }

  const prepared = await prepareImageBlob(file);
  const selectedBlob = selectImageBlob(
    prepared,
    options.renderMaxEdge ?? 4_096,
  );
  return {
    dataUrl: await blobToDataUrl(selectedBlob),
    dimensions: prepared.metadata,
    asset: null,
  };
}

export async function readImageFile(file: File): Promise<string> {
  return (await prepareImageFile(file)).dataUrl;
}

export function readImageFileWithMetadata(
  file: File,
  options?: ReadImageFileOptions,
): Promise<ReadImageFileResult> {
  return prepareImageFile(file, options);
}

const COMBINING_MARKS = /[\u0300-\u036f]/g;
const UNSAFE_FILE_NAME_CHARACTERS = /[\u0000-\u001f\u007f<>:"/\\|?*]+/g;
const WINDOWS_RESERVED_FILE_NAME =
  /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;

export function safeFileName(value: string): string {
  let result = value
    .normalize("NFKD")
    .replace(COMBINING_MARKS, "")
    .replace(UNSAFE_FILE_NAME_CHARACTERS, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.\s-]+|[.\s-]+$/g, "");

  if (!result) {
    return "tabletop";
  }

  if (WINDOWS_RESERVED_FILE_NAME.test(result)) {
    result = `_${result}`;
  }

  return result;
}

export function downloadJson(filename: string, data: unknown): void {
  const serialized = JSON.stringify(data, null, 2);

  if (serialized === undefined) {
    throw new Error("Os dados não podem ser convertidos para JSON.");
  }

  const safeName = safeFileName(filename);
  const downloadName = safeName.toLowerCase().endsWith(".json")
    ? safeName
    : `${safeName}.json`;
  const blob = new Blob([`${serialized}\n`], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = downloadName;
  anchor.style.display = "none";
  document.body.append(anchor);

  try {
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

export function exportDocument(
  document: object & { title?: string },
  filename = document.title ?? "mesa-recuperada",
): void {
  downloadJson(safeFileName(filename), document);
}

export async function readJsonFile(file: File): Promise<unknown> {
  const contents = await file.text();

  try {
    return JSON.parse(contents) as unknown;
  } catch (error) {
    throw new Error("O arquivo JSON é inválido.", { cause: error });
  }
}

