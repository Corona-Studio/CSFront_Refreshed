import { describe, expect, it } from "vitest";

import { queryKeys } from "@/requests/queryKeys";

describe("queryKeys", () => {
    it("produces hierarchical keys whose prefixes support TanStack Query invalidation", () => {
        expect(queryKeys.user.isPaid().slice(0, 1)).toEqual(queryKeys.user.all);
        expect(queryKeys.user.channelInfo().slice(0, 1)).toEqual(queryKeys.user.all);
        expect(queryKeys.user.devices().slice(0, 1)).toEqual(queryKeys.user.all);
        expect(queryKeys.user.sponsorVerification().slice(0, 1)).toEqual(queryKeys.user.all);

        expect(queryKeys.builds.stable("net10.0")).toEqual(["builds", "stable", "net10.0"]);
        expect(queryKeys.builds.stable()).toEqual(["builds", "stable"]);
        expect(queryKeys.builds.detectedPlatform()).toEqual(["builds", "detectedPlatform"]);

        expect(queryKeys.notifications.launcher()).toEqual(["notifications", "launcher"]);

        const params = { search: "steve", page: 2, pageSize: 20 };
        expect(queryKeys.admin.dashboard.overview(30)).toEqual(["admin", "dashboard", "overview", 30]);
        expect(queryKeys.admin.builds.list()).toEqual(["admin", "builds", "list"]);
        expect(queryKeys.admin.users.list(params)).toEqual(["admin", "users", "list", "steve", 2, 20]);
        expect(queryKeys.admin.users.list(params).slice(0, 2)).toEqual(queryKeys.admin.users.all);
        expect(queryKeys.admin.sponsors.list(params)).toEqual(["admin", "sponsors", "list", "steve", 2, 20]);
        expect(queryKeys.admin.sponsors.list(params).slice(0, 2)).toEqual(queryKeys.admin.sponsors.all);
        expect(queryKeys.admin.notifications.list(params)).toEqual(["admin", "notifications", "list", "steve", 2, 20]);
        expect(queryKeys.admin.notifications.list(params).slice(0, 2)).toEqual(queryKeys.admin.notifications.all);
        expect(queryKeys.admin.contributions.list()).toEqual(["admin", "contributions", "list"]);
        expect(queryKeys.admin.contributions.detail("res-1")).toEqual(["admin", "contributions", "detail", "res-1"]);
        expect(queryKeys.admin.contributions.detail("res-1").slice(0, 2)).toEqual(queryKeys.admin.contributions.all);
    });
});
