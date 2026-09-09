import { apiFetch } from "@/api/client";
import type { Profile } from "@/types/api";

export function getProfile(): Promise<Profile> {
  return apiFetch<Profile>("/profile");
}

export function updateProfile(displayName: string | null): Promise<Profile> {
  return apiFetch<Profile>("/profile", {
    method: "PATCH",
    body: { displayName },
  });
}

export function deleteAccount(confirmEmail: string): Promise<void> {
  return apiFetch<void>("/profile", {
    method: "DELETE",
    body: { confirmEmail },
  });
}
