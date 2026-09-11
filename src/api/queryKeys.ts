export const queryKeys = {
  campaigns: {
    all: ["campaigns"] as const,
    detail: (id: string) => ["campaigns", id] as const,
    tabletop: (id: string) => ["campaigns", id, "tabletop"] as const,
    members: (id: string) => ["campaigns", id, "members"] as const,
    invites: (id: string) => ["campaigns", id, "invites"] as const,
  },
  invites: {
    preview: (token: string) => ["invites", token] as const,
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
  catalog: {
    all: (campaignId: string | null) => ["catalog", campaignId] as const,
  },
  characters: {
    all: ["characters"] as const,
    byCampaign: (id: string) => ["characters", "campaign", id] as const,
    detail: (id: string) => ["characters", id] as const,
  },
  bestiary: {
    all: ["bestiary"] as const,
    detail: (id: string) => ["bestiary", id] as const,
  },
  profile: {
    me: ["profile"] as const,
  },
} as const;
