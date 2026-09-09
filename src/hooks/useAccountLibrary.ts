import { useQuery } from "@tanstack/react-query";
import {
  EMPTY_ACCOUNT_LIBRARY,
  loadAccountLibrary,
  type AccountLibrarySnapshot,
} from "@/stores/sync/accountLibrary";

export function useAccountLibrary(enabled: boolean): AccountLibrarySnapshot {
  const query = useQuery({
    queryKey: ["account-library"],
    queryFn: loadAccountLibrary,
    enabled,
    staleTime: 60_000,
  });

  return query.data ?? EMPTY_ACCOUNT_LIBRARY;
}
