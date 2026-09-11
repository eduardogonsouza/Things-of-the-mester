import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { listCatalog } from "@/api/catalog";
import { queryKeys } from "@/api/queryKeys";
import { buildOrdemCatalog, EMPTY_CATALOG, type OrdemCatalog } from "@/helpers/ordem/catalog";

const CATALOG_STALE_MS = 30 * 60 * 1000;

export interface CatalogState {
  catalog: OrdemCatalog;
  pending: boolean;
  failed: boolean;
  retry: () => void;
}

export function useOrdemCatalog(campaignId?: string): CatalogState {
  const query = useQuery({
    queryKey: queryKeys.catalog.all(campaignId ?? null),
    queryFn: () => listCatalog(campaignId),
    staleTime: CATALOG_STALE_MS,
    gcTime: CATALOG_STALE_MS,
  });

  const catalog = useMemo(
    () => (query.data ? buildOrdemCatalog(query.data) : EMPTY_CATALOG),
    [query.data],
  );

  return {
    catalog,
    pending: query.isPending,
    failed: query.isError,
    retry: () => void query.refetch(),
  };
}
