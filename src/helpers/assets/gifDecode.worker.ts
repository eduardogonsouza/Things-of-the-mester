import {
  decodeGifFrames,
  type GifDecodeWorkerRequest,
  type GifDecodeWorkerResponse,
} from "@/helpers/assets/gifDecoder";

const worker = self as unknown as Worker;

worker.onmessage = (event: MessageEvent<GifDecodeWorkerRequest>) => {
  try {
    const payload = decodeGifFrames(
      event.data.data,
      event.data.maxDecodedBytes,
    );
    const response: GifDecodeWorkerResponse = { ok: true, payload };
    worker.postMessage(
      response,
      payload.frames.map((frame) => frame.patch),
    );
  } catch (error) {
    const response: GifDecodeWorkerResponse = {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Não foi possível decodificar o GIF.",
    };
    worker.postMessage(response);
  }
};
