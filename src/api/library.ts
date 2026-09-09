import { apiFetch } from "@/api/client";
import type { ObjectLibraryItem, TokenLibraryItem } from "@/types/api";

export async function listTokenItems(): Promise<TokenLibraryItem[]> {
  const response = await apiFetch<{ items: TokenLibraryItem[] }>(
    "/library/tokens",
  );
  return response.items;
}

export function createTokenItem(
  input: Partial<TokenLibraryItem> & { name: string },
): Promise<TokenLibraryItem> {
  return apiFetch<TokenLibraryItem>("/library/tokens", {
    method: "POST",
    body: input,
  });
}

export function updateTokenItem(
  id: string,
  input: Partial<TokenLibraryItem>,
): Promise<TokenLibraryItem> {
  return apiFetch<TokenLibraryItem>(`/library/tokens/${id}`, {
    method: "PATCH",
    body: input,
  });
}

export function deleteTokenItem(id: string): Promise<void> {
  return apiFetch<void>(`/library/tokens/${id}`, { method: "DELETE" });
}

export async function listObjectItems(): Promise<ObjectLibraryItem[]> {
  const response = await apiFetch<{ items: ObjectLibraryItem[] }>(
    "/library/objects",
  );
  return response.items;
}

export function createObjectItem(
  input: Partial<ObjectLibraryItem> & { name: string },
): Promise<ObjectLibraryItem> {
  return apiFetch<ObjectLibraryItem>("/library/objects", {
    method: "POST",
    body: input,
  });
}

export function updateObjectItem(
  id: string,
  input: Partial<ObjectLibraryItem>,
): Promise<ObjectLibraryItem> {
  return apiFetch<ObjectLibraryItem>(`/library/objects/${id}`, {
    method: "PATCH",
    body: input,
  });
}

export function deleteObjectItem(id: string): Promise<void> {
  return apiFetch<void>(`/library/objects/${id}`, { method: "DELETE" });
}
