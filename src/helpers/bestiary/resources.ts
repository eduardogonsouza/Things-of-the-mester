export type ResourceMode = "pe-san" | "pd";

export const RESOURCE_MODE_KEY = "recurso";

export function readResourceMode(data: Record<string, unknown>): ResourceMode {
  return data[RESOURCE_MODE_KEY] === "pd" ? "pd" : "pe-san";
}
