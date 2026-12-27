export const queryKeys = {
  applications: {
    all: ["applications"] as const,
    lists: () => [...queryKeys.applications.all, "list"] as const,
    list: (params: Record<string, unknown>) =>
      [...queryKeys.applications.lists(), params] as const,
    details: () => [...queryKeys.applications.all, "detail"] as const,
    detail: (id: string) => [...queryKeys.applications.details(), id] as const,
    stats: () => [...queryKeys.applications.all, "stats"] as const,
    events: (id: string) =>
      [...queryKeys.applications.detail(id), "events"] as const,
  },
  mails: {
    all: ["mails"] as const,
    list: () => [...queryKeys.mails.all, "list"] as const,
  },
} as const;
