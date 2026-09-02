const MEGABYTE = 1024 * 1024;
const ASSUMED_DEVICE_MEMORY_GB = 4;

function deviceMemoryGb(): number {
  const reported = (
    globalThis.navigator as Navigator & { deviceMemory?: number } | undefined
  )?.deviceMemory;

  return typeof reported === "number" && Number.isFinite(reported) && reported > 0
    ? reported
    : ASSUMED_DEVICE_MEMORY_GB;
}

function budget(shareOfDeviceMemory: number, min: number, max: number): number {
  const bytes = deviceMemoryGb() * 1024 * MEGABYTE * shareOfDeviceMemory;
  return Math.round(Math.min(Math.max(bytes, min * MEGABYTE), max * MEGABYTE));
}

export const DECODED_IMAGE_BUDGET_BYTES = budget(0.024, 48, 128);
export const ASSET_BLOB_BUDGET_BYTES = budget(0.016, 32, 96);
export const GIF_FRAME_BUDGET_BYTES = budget(0.012, 24, 64);
export const IMAGE_PAYLOAD_BUDGET_BYTES = budget(0.008, 16, 48);
