const LAST_ACCOUNT_KEY = "mester-tabletop:last-account";
const ACCOUNT_ID_PATTERN = /^[0-9a-f-]{8,64}$/i;

function readLastAccountId(): string | null {
  try {
    const stored = localStorage.getItem(LAST_ACCOUNT_KEY);
    return stored && ACCOUNT_ID_PATTERN.test(stored) ? stored : null;
  } catch {
    return null;
  }
}

function writeLastAccountId(userId: string): void {
  try {
    localStorage.setItem(LAST_ACCOUNT_KEY, userId);
  } catch {
    return;
  }
}

export async function purgeAccountScopedCaches(): Promise<void> {
  const [{ clearRemoteAssetIdMap }, { clearRemoteTabletopCaches }, { clearUploadedAssetUriCache }] =
    await Promise.all([
      import("@/helpers/assets/localAssetRegistry"),
      import("@/stores/remoteStore"),
      import("@/stores/sync/assetPipeline"),
    ]);

  clearUploadedAssetUriCache();
  await Promise.allSettled([
    clearRemoteTabletopCaches(),
    clearRemoteAssetIdMap(),
  ]);
}

export async function reconcileAccountScope(userId: string): Promise<void> {
  if (!ACCOUNT_ID_PATTERN.test(userId) || readLastAccountId() === userId) {
    return;
  }

  await purgeAccountScopedCaches();
  writeLastAccountId(userId);
}
