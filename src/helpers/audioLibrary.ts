import { createId, type AudioLibraryItem, type AudioTrackKind } from "@/helpers/model";
import { putAudioBlob } from "@/stores/audioStore";

export const MAX_AUDIO_FILE_SIZE_MB = 30;
export const MAX_AUDIO_FILE_SIZE = MAX_AUDIO_FILE_SIZE_MB * 1024 * 1024;

export const AUDIO_FILE_ACCEPT = ".mp3,.ogg,.wav,.webm,.m4a,.aac,.flac,audio/*";

export function validateAudioFile(file: File): void {
  const normalizedType = file.type.trim().toLowerCase();

  if (normalizedType.length > 0 && !normalizedType.startsWith("audio/")) {
    throw new Error("Use um arquivo de áudio (MP3, OGG, WAV, M4A ou FLAC).");
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    throw new Error("O arquivo de áudio está vazio ou é inválido.");
  }

  if (file.size > MAX_AUDIO_FILE_SIZE) {
    throw new Error(
      `O áudio deve ter no máximo ${MAX_AUDIO_FILE_SIZE_MB} MB.`,
    );
  }
}

export function audioNameFromFile(file: File, fallback: string): string {
  const withoutExtension = file.name.replace(/\.[^.]+$/, "").trim();
  return withoutExtension.slice(0, 60) || fallback;
}

const UNSUPPORTED_STREAMING_HOSTS = [
  "youtube.com",
  "youtu.be",
  "music.youtube.com",
  "vimeo.com",
  "twitch.tv",
  "tiktok.com",
  "spotify.com",
  "soundcloud.com",
  "facebook.com",
  "instagram.com",
];

function isUnsupportedStreamingHost(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^www\./, "");
  return UNSUPPORTED_STREAMING_HOSTS.some(
    (host) => normalized === host || normalized.endsWith(`.${host}`),
  );
}

export async function createAudioItemFromFile(
  file: File,
  kind: AudioTrackKind,
  fallbackName: string,
): Promise<AudioLibraryItem> {
  validateAudioFile(file);

  const blobId = createId("audio-blob");
  const name = audioNameFromFile(file, fallbackName);
  await putAudioBlob(blobId, file, name);

  return {
    id: createId("audio"),
    name,
    kind,
    url: null,
    blobId,
    volume: 1,
    loop: kind === "music",
  };
}

export function createAudioItemFromUrl(
  rawUrl: string,
  kind: AudioTrackKind,
  fallbackName: string,
): AudioLibraryItem {
  const trimmed = rawUrl.trim();
  let parsed: URL;

  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Informe um endereço http:// ou https:// válido.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Informe um endereço http:// ou https:// válido.");
  }

  if (isUnsupportedStreamingHost(parsed.hostname)) {
    throw new Error(
      "Links do YouTube e de outros players de vídeo não funcionam aqui — a página deles não é um arquivo de áudio direto. Baixe o áudio e importe como arquivo, ou cole o endereço direto de um MP3/OGG/WAV.",
    );
  }

  const lastSegment = decodeURIComponent(
    parsed.pathname.split("/").filter(Boolean).at(-1) ?? "",
  ).replace(/\.[^.]+$/, "");

  return {
    id: createId("audio"),
    name: lastSegment.slice(0, 60) || fallbackName,
    kind,
    url: parsed.href,
    blobId: null,
    volume: 1,
    loop: kind === "music",
  };
}
