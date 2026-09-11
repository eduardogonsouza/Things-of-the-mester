import { useQueries } from "@tanstack/react-query";
import { signAssets } from "@/api/assets";
import { queryKeys } from "@/api/queryKeys";

const SIGN_CHUNK = 500;
const FLUSH_WINDOW_MS = 50;
const SIGNED_URL_STALE_MS = 50 * 60_000;

let pending = new Set<string>();
let flushTimer: number | null = null;
let flushPromise: Promise<Map<string, string>> | null = null;
let resolveFlush: ((urls: Map<string, string>) => void) | null = null;
let rejectFlush: ((reason: unknown) => void) | null = null;

async function runFlush(ids: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>();

  for (let index = 0; index < ids.length; index += SIGN_CHUNK) {
    const chunk = ids.slice(index, index + SIGN_CHUNK);
    const { assets } = await signAssets(chunk);
    assets.forEach((asset) => {
      if (asset.url) urls.set(asset.id, asset.url);
    });
  }

  return urls;
}

function scheduleFlush(): Promise<Map<string, string>> {
  if (!flushPromise) {
    flushPromise = new Promise<Map<string, string>>((resolve, reject) => {
      resolveFlush = resolve;
      rejectFlush = reject;
    });
  }

  if (flushTimer === null) {
    flushTimer = window.setTimeout(() => {
      const ids = Array.from(pending);
      const resolve = resolveFlush;
      const reject = rejectFlush;

      pending = new Set();
      flushTimer = null;
      flushPromise = null;
      resolveFlush = null;
      rejectFlush = null;

      runFlush(ids).then(
        (urls) => resolve?.(urls),
        (error: unknown) => reject?.(error),
      );
    }, FLUSH_WINDOW_MS);
  }

  return flushPromise;
}

async function signOne(assetId: string): Promise<string | null> {
  pending.add(assetId);
  const urls = await scheduleFlush();
  return urls.get(assetId) ?? null;
}

export function useSignedAssetUrls(
  assetIds: Array<string | null | undefined>,
): Map<string, string> {
  const unique = Array.from(
    new Set(assetIds.filter((id): id is string => typeof id === "string" && id.length > 0)),
  );

  const results = useQueries({
    queries: unique.map((assetId) => ({
      queryKey: queryKeys.assets.url(assetId),
      queryFn: () => signOne(assetId),
      staleTime: SIGNED_URL_STALE_MS,
      gcTime: SIGNED_URL_STALE_MS + 300_000,
    })),
  });

  const urls = new Map<string, string>();
  unique.forEach((assetId, index) => {
    const url = results[index]?.data;
    if (url) urls.set(assetId, url);
  });

  return urls;
}
