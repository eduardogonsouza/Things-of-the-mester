export const MAX_IMAGE_DIMENSION = 16_384;
export const MAX_IMAGE_PIXELS = 64 * 1024 * 1024;
export const MAX_IMAGE_DECODED_BYTES = MAX_IMAGE_PIXELS * 4;
export const IMAGE_DECODE_WORKING_SET_BUDGET_BYTES = MAX_IMAGE_DECODED_BYTES;
export const DEFAULT_RENDER_MAX_EDGE = 4_096;
export const IMAGE_DERIVATIVE_EDGES = [512, 1_024, 2_048, 4_096] as const;
export const MAX_CONCURRENT_IMAGE_DECODES = Math.max(
  1,
  Math.floor(
    IMAGE_DECODE_WORKING_SET_BUDGET_BYTES / MAX_IMAGE_DECODED_BYTES,
  ),
);

let activeImageDecodes = 0;
const imageDecodeQueue: Array<() => void> = [];

async function withImageDecodeSlot<T>(operation: () => Promise<T>): Promise<T> {
  if (activeImageDecodes >= MAX_CONCURRENT_IMAGE_DECODES) {
    await new Promise<void>((resolve) => imageDecodeQueue.push(resolve));
  }
  activeImageDecodes += 1;
  try {
    return await operation();
  } finally {
    activeImageDecodes = Math.max(0, activeImageDecodes - 1);
    imageDecodeQueue.shift()?.();
  }
}

export interface ImageDimensions {
  width: number;
  height: number;
  pixels: number;
  decodedBytes: number;
}

export interface ImageDerivative {
  maxEdge: number;
  width: number;
  height: number;
  blob: Blob;
}

export interface PreparedImageBlob {
  original: Blob;
  metadata: ImageDimensions;
  derivatives: ImageDerivative[];
}

export interface PrepareImageOptions {
  derivativeEdges?: readonly number[];
  generateDerivatives?: boolean;
}

interface DecodedImageSource {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

function dimensions(width: number, height: number): ImageDimensions {
  const pixels = width * height;
  return {
    width,
    height,
    pixels,
    decodedBytes: pixels * 4,
  };
}

export function validateImageDimensions(
  width: number,
  height: number,
): ImageDimensions {
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new Error("A imagem não possui dimensões válidas.");
  }

  if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
    throw new Error(
      `A imagem deve ter no máximo ${MAX_IMAGE_DIMENSION.toLocaleString("pt-BR")} px em cada lado.`,
    );
  }

  const result = dimensions(width, height);
  if (result.pixels > MAX_IMAGE_PIXELS) {
    throw new Error(
      `A imagem deve ter no máximo ${Math.floor(MAX_IMAGE_PIXELS / 1_000_000)} megapixels.`,
    );
  }

  return result;
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

function readUint24LittleEndian(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] ?? 0) |
    ((bytes[offset + 1] ?? 0) << 8) |
    ((bytes[offset + 2] ?? 0) << 16)
  );
}

function pngDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (
    bytes.length < 24 ||
    bytes[0] !== 0x89 ||
    ascii(bytes, 1, 3) !== "PNG" ||
    ascii(bytes, 12, 4) !== "IHDR"
  ) {
    return null;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return validateImageDimensions(view.getUint32(16), view.getUint32(20));
}

function gifDimensions(bytes: Uint8Array): ImageDimensions | null {
  const signature = bytes.length >= 10 ? ascii(bytes, 0, 6) : "";
  if (signature !== "GIF87a" && signature !== "GIF89a") {
    return null;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return validateImageDimensions(
    view.getUint16(6, true),
    view.getUint16(8, true),
  );
}

function jpegDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return null;
  }

  let offset = 2;
  while (offset + 8 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    const marker = bytes[offset + 1] ?? 0;
    offset += 2;
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01) {
      continue;
    }
    if (marker >= 0xd0 && marker <= 0xd7) {
      continue;
    }
    if (offset + 2 > bytes.length) {
      return null;
    }

    const segmentLength = ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0);
    if (segmentLength < 2 || offset + segmentLength > bytes.length) {
      return null;
    }

    const isStartOfFrame =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isStartOfFrame && segmentLength >= 7) {
      const height = ((bytes[offset + 3] ?? 0) << 8) | (bytes[offset + 4] ?? 0);
      const width = ((bytes[offset + 5] ?? 0) << 8) | (bytes[offset + 6] ?? 0);
      return validateImageDimensions(width, height);
    }

    offset += segmentLength;
  }

  return null;
}

function webpDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (
    bytes.length < 30 ||
    ascii(bytes, 0, 4) !== "RIFF" ||
    ascii(bytes, 8, 4) !== "WEBP"
  ) {
    return null;
  }

  const chunk = ascii(bytes, 12, 4);
  if (chunk === "VP8X") {
    return validateImageDimensions(
      1 + readUint24LittleEndian(bytes, 24),
      1 + readUint24LittleEndian(bytes, 27),
    );
  }

  if (chunk === "VP8L" && bytes[20] === 0x2f) {
    const bits =
      (bytes[21] ?? 0) |
      ((bytes[22] ?? 0) << 8) |
      ((bytes[23] ?? 0) << 16) |
      ((bytes[24] ?? 0) << 24);
    return validateImageDimensions(
      1 + (bits & 0x3fff),
      1 + ((bits >>> 14) & 0x3fff),
    );
  }

  if (
    chunk === "VP8 " &&
    bytes[23] === 0x9d &&
    bytes[24] === 0x01 &&
    bytes[25] === 0x2a
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return validateImageDimensions(
      view.getUint16(26, true) & 0x3fff,
      view.getUint16(28, true) & 0x3fff,
    );
  }

  return null;
}

export async function readEncodedImageDimensions(
  blob: Blob,
): Promise<ImageDimensions | null> {
  const header = new Uint8Array(
    await blob.slice(0, Math.min(blob.size, 512 * 1024)).arrayBuffer(),
  );

  return (
    pngDimensions(header) ??
    gifDimensions(header) ??
    jpegDimensions(header) ??
    webpDimensions(header)
  );
}

function decodeTargetSize(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } | null {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) {
    return null;
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

async function decodeImage(
  blob: Blob,
  maxEdge = DEFAULT_RENDER_MAX_EDGE,
  intrinsic?: ImageDimensions | null,
): Promise<DecodedImageSource> {
  if (typeof globalThis.createImageBitmap === "function") {
    const source = intrinsic ?? (await readEncodedImageDimensions(blob));
    const target = source
      ? decodeTargetSize(source.width, source.height, maxEdge)
      : null;
    const options: ImageBitmapOptions = target
      ? {
          imageOrientation: "from-image",
          resizeWidth: target.width,
          resizeHeight: target.height,
          resizeQuality: "high",
        }
      : { imageOrientation: "from-image" };

    let bitmap: ImageBitmap;
    try {
      bitmap = await globalThis.createImageBitmap(blob, options);
    } catch {
      bitmap = await globalThis.createImageBitmap(blob);
    }
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      close: () => bitmap.close(),
    };
  }

  if (typeof Image !== "function" || typeof URL.createObjectURL !== "function") {
    throw new Error("Este navegador não consegue decodificar a imagem.");
  }

  const objectUrl = URL.createObjectURL(blob);
  const image = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Não foi possível decodificar a imagem."));
      image.src = objectUrl;
    });
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }

  return {
    source: image,
    width: image.naturalWidth || image.width,
    height: image.naturalHeight || image.height,
    close: () => {
      image.onload = null;
      image.onerror = null;
      image.src = "";
      URL.revokeObjectURL(objectUrl);
    },
  };
}

function derivativeDimensions(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function outputMimeType(inputType: string): string {
  if (inputType === "image/jpeg") {
    return "image/jpeg";
  }
  if (inputType === "image/webp") {
    return "image/webp";
  }
  return "image/png";
}

async function canvasToBlob(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  type: string,
): Promise<Blob> {
  if ("convertToBlob" in canvas) {
    return canvas.convertToBlob({ type, quality: 0.9 });
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("Não foi possível criar o derivado da imagem.")),
      type,
      0.9,
    );
  });
}

async function createDerivative(
  decoded: DecodedImageSource,
  inputType: string,
  maxEdge: number,
): Promise<ImageDerivative> {
  const size = derivativeDimensions(decoded.width, decoded.height, maxEdge);
  const canvas =
    typeof OffscreenCanvas === "function"
      ? new OffscreenCanvas(size.width, size.height)
      : document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d", {
    alpha: inputType !== "image/jpeg",
  }) as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
  if (!context) {
    throw new Error("O navegador não conseguiu redimensionar a imagem.");
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(decoded.source, 0, 0, size.width, size.height);
  const blob = await canvasToBlob(canvas, outputMimeType(inputType));
  canvas.width = 0;
  canvas.height = 0;

  return { maxEdge, ...size, blob };
}

export async function inspectImageBlob(blob: Blob): Promise<ImageDimensions> {
  const encodedDimensions = await readEncodedImageDimensions(blob);
  if (encodedDimensions) {
    return validateImageDimensions(
      encodedDimensions.width,
      encodedDimensions.height,
    );
  }

  return withImageDecodeSlot(async () => {
    const decoded = await decodeImage(blob);
    try {
      return validateImageDimensions(decoded.width, decoded.height);
    } finally {
      decoded.close();
    }
  });
}

export async function prepareImageBlob(
  blob: Blob,
  options: PrepareImageOptions = {},
): Promise<PreparedImageBlob> {
  const encodedDimensions = await readEncodedImageDimensions(blob);
  if (encodedDimensions) {
    validateImageDimensions(encodedDimensions.width, encodedDimensions.height);
  }

  return withImageDecodeSlot(async () => {
    const decoded = await decodeImage(blob, DEFAULT_RENDER_MAX_EDGE, encodedDimensions);
    try {
      const metadata = encodedDimensions
        ? validateImageDimensions(encodedDimensions.width, encodedDimensions.height)
        : validateImageDimensions(decoded.width, decoded.height);
      const isAnimatedFormat = blob.type.toLowerCase() === "image/gif";
      if (options.generateDerivatives === false || isAnimatedFormat) {
        return { original: blob, metadata, derivatives: [] };
      }

      const requestedEdges = options.derivativeEdges ?? IMAGE_DERIVATIVE_EDGES;
      const edges = [...new Set(requestedEdges)]
        .filter(
          (edge) =>
            Number.isSafeInteger(edge) &&
            edge > 0 &&
            edge < Math.max(metadata.width, metadata.height),
        )
        .sort((left, right) => left - right);
      const derivatives: ImageDerivative[] = [];
      for (const edge of edges) {
        derivatives.push(await createDerivative(decoded, blob.type, edge));
      }

      return { original: blob, metadata, derivatives };
    } finally {
      decoded.close();
    }
  });
}

export function selectImageBlob(
  image: PreparedImageBlob,
  desiredMaxEdge = DEFAULT_RENDER_MAX_EDGE,
): Blob {
  if (desiredMaxEdge >= Math.max(image.metadata.width, image.metadata.height)) {
    return image.original;
  }
  const candidates = image.derivatives
    .filter((derivative) => derivative.maxEdge >= desiredMaxEdge)
    .sort((left, right) => left.maxEdge - right.maxEdge);
  if (candidates[0]) {
    return candidates[0].blob;
  }
  return image.original;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Não foi possível ler a imagem."));
      }
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error("Não foi possível ler a imagem."));
    reader.onabort = () =>
      reject(new Error("A leitura da imagem foi cancelada."));
    reader.readAsDataURL(blob);
  });
}
