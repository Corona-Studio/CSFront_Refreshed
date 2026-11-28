export interface PagedQueryParams {
    search: string;
    page: number;
    pageSize: number;
}

export const queryKeys = {
    user: {
        all: ["user"] as const,
        isPaid: () => ["user", "isPaid"] as const,
        channelInfo: () => ["user", "channelInfo"] as const,
        devices: () => ["user", "devices"] as const,
        sponsorVerification: () => ["user", "sponsorVerification"] as const
    },
    builds: {
        all: ["builds"] as const,
        stable: (frameworkToken?: string) =>
            frameworkToken ? (["builds", "stable", frameworkToken] as const) : (["builds", "stable"] as const),
        detectedPlatform: () => ["builds", "detectedPlatform"] as const
    },
    notifications: {
        all: ["notifications"] as const,
        launcher: () => ["notifications", "launcher"] as const
    },
    admin: {
        all: ["admin"] as const,
        dashboard: {
            all: ["admin", "dashboard"] as const,
            overview: (days: number) => ["admin", "dashboard", "overview", days] as const
        },
        builds: {
            all: ["admin", "builds"] as const,
            list: () => ["admin", "builds", "list"] as const
        },
        users: {
            all: ["admin", "users"] as const,
            list: (params: PagedQueryParams) =>
                ["admin", "users", "list", params.search, params.page, params.pageSize] as const
        },
        sponsors: {
            all: ["admin", "sponsors"] as const,
            list: (params: PagedQueryParams) =>
                ["admin", "sponsors", "list", params.search, params.page, params.pageSize] as const
        },
        notifications: {
            all: ["admin", "notifications"] as const,
            list: (params: PagedQueryParams) =>
                ["admin", "notifications", "list", params.search, params.page, params.pageSize] as const
        },
        contributions: {
            all: ["admin", "contributions"] as const,
            list: () => ["admin", "contributions", "list"] as const,
            detail: (resourceId: string) => ["admin", "contributions", "detail", resourceId] as const
        }
    }
} as const;
