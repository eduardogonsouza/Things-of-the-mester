import { decompressFrame, parseGIF } from "gifuct-js";
import { validateImageDimensions } from "@/helpers/assets/imagePipeline";

export interface DecodedGifFramePayload {
  dims: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  delay: number;
  disposalType: number;
  patch: ArrayBuffer;
}

export interface DecodedGifPayload {
  width: number;
  height: number;
  decodedBytes: number;
  staticOnly: boolean;
  frames: DecodedGifFramePayload[];
}

export interface GifDecodeWorkerRequest {
  data: ArrayBuffer;
  maxDecodedBytes: number;
}

export type GifDecodeWorkerResponse =
  | { ok: true; payload: DecodedGifPayload }
  | { ok: false; error: string };

function imageFrames(parsed: ReturnType<typeof parseGIF>) {
  return parsed.frames.filter((frame) => "image" in frame);
}

export function decodeGifFrames(
  data: ArrayBuffer,
  maxDecodedBytes: number,
): DecodedGifPayload {
  const parsed = parseGIF(data);
  validateImageDimensions(parsed.lsd.width, parsed.lsd.height);
  const sources = imageFrames(parsed);
  if (sources.length === 0) {
    throw new Error("O GIF não contém quadros válidos.");
  }

  const decodedBytes = sources.reduce(
    (bytes, source) =>
      bytes +
      ("image" in source
        ? source.image.descriptor.width * source.image.descriptor.height * 4
        : 0),
    0,
  );
  const staticOnly = decodedBytes > Math.max(0, maxDecodedBytes);
  const firstFrameBytes =
    "image" in sources[0]
      ? sources[0].image.descriptor.width *
        sources[0].image.descriptor.height *
        4
      : 0;
  if (firstFrameBytes > Math.max(0, maxDecodedBytes)) {
    throw new Error("O GIF excede o orçamento de memória para decodificação.");
  }
  const selectedSources = staticOnly ? sources.slice(0, 1) : sources;
  const frames: DecodedGifFramePayload[] = [];

  for (const source of selectedSources) {
    const frame = decompressFrame(source, parsed.gct, true);
    frame.pixels = [];
    const patch = new Uint8ClampedArray(frame.patch);
    frames.push({
      dims: { ...frame.dims },
      delay: frame.delay,
      disposalType: frame.disposalType,
      patch: patch.buffer,
    });
  }

  return {
    width: parsed.lsd.width,
    height: parsed.lsd.height,
    decodedBytes,
    staticOnly,
    frames,
  };
}
