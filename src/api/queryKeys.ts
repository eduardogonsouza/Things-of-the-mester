export const queryKeys = {
  campaigns: {
    all: ["campaigns"] as const,
    detail: (id: string) => ["campaigns", id] as const,
    tabletops: (id: string) => ["campaigns", id, "tabletops"] as const,
  },
  tabletops: {
    detail: (id: string) => ["tabletops", id] as const,
  },
  library: {
    tokens: ["library", "tokens"] as const,
    objects: ["library", "objects"] as const,
  },
  assets: {
    url: (id: string) => ["asset-url", id] as const,
  },
  trash: {
    campaigns: ["trash", "campaigns"] as const,
    tabletops: ["trash", "tabletops"] as const,
  },
  prep: {
    tabletop: (id: string) => ["tabletops", id, "prep"] as const,
  },
  bestiary: {
    all: ["bestiary"] as const,
    detail: (id: string) => ["bestiary", id] as const,
  },
  profile: {
    me: ["profile"] as const,
  },
} as const;
