import { afterEach, describe, expect, it } from "vitest";

import {
    AdminUserType,
    acceptContributionAsync,
    banContributionUserAsync,
    deleteAdminNotificationAsync,
    deleteContributionItemAsync,
    getAdminBuildsAsync,
    getAdminNotificationsAsync,
    getAdminUsersAsync,
    getDashboardOverviewAsync,
    getPendingContributionDetailAsync,
    getPendingContributionsAsync,
    getSponsorUsersAsync,
    querySponsorInfoAsync,
    refreshBuildCacheAsync,
    setBuildPublishedAsync,
    setUserAsSponsorAsync,
    updateAdminNotificationAsync,
    updateAdminUserTypeAsync
} from "@/requests/AdminRequests";
import { csBackend } from "@/requests/ApiConstants";

const originalAdapter = csBackend.defaults.adapter;
afterEach(() => {
    csBackend.defaults.adapter = originalAdapter;
});

describe("AdminRequests URL encoding", () => {
    it("encodes dynamic path parameters on contribution and user moderation endpoints", async () => {
        const requests: { method?: string; url?: string }[] = [];
        csBackend.defaults.adapter = async (config) => {
            requests.push({ method: config.method, url: config.url });
            expect(config.headers.Authorization).toBe("Bearer admin-token");
            return { config, status: 200, statusText: "OK", headers: {}, data: {} };
        };

        await getPendingContributionDetailAsync("admin-token", "mod/a?b=1#c");
        await deleteContributionItemAsync("admin-token", "translation", "item/2?x=y");
        await banContributionUserAsync("admin-token", "user/3?role=admin");
        await acceptContributionAsync("admin-token", "res/4#frag", { translatedName: "名称", tags: ["tag"] });
        await updateAdminUserTypeAsync("admin-token", "user/5", AdminUserType.Reviewer);
        await updateAdminNotificationAsync("admin-token", "notif/6", {
            title: "t",
            content: "c",
            author: "a"
        });
        await deleteAdminNotificationAsync("admin-token", "notif/7");

        expect(requests).toEqual([
            { method: "get", url: "/Admin/contributions/mod%2Fa%3Fb%3D1%23c" },
            { method: "delete", url: "/Admin/contributions/translation/item%2F2%3Fx%3Dy" },
            { method: "post", url: "/User/user%2F3%3Frole%3Dadmin/ban" },
            { method: "post", url: "/Admin/contributions/res%2F4%23frag/accept" },
            { method: "patch", url: "/Admin/users/user%2F5/type" },
            { method: "put", url: "/Admin/notifications/notif%2F6" },
            { method: "delete", url: "/Admin/notifications/notif%2F7" }
        ]);
    });
});

describe("AdminRequests endpoints and query parameters", () => {
    it("omits blank search parameter and forwards AbortSignal on paged queries", async () => {
        const controller = new AbortController();
        const calls: { url?: string; params?: unknown; signal?: unknown }[] = [];
        csBackend.defaults.adapter = async (config) => {
            calls.push({ url: config.url, params: config.params, signal: config.signal });
            return {
                config,
                status: 200,
                statusText: "OK",
                headers: {},
                data: { items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 }
            };
        };

        await getAdminUsersAsync("token", "", 1, 20, { signal: controller.signal });
        await getSponsorUsersAsync("token", "alice", 2, 10);
        await getAdminNotificationsAsync("token", "update", 3, 15);

        expect(calls).toEqual([
            {
                url: "/Admin/users",
                params: { search: undefined, page: 1, pageSize: 20 },
                signal: controller.signal
            },
            {
                url: "/Admin/sponsor/users",
                params: { search: "alice", page: 2, pageSize: 10 },
                signal: undefined
            },
            {
                url: "/Admin/notifications",
                params: { search: "update", page: 3, pageSize: 15 },
                signal: undefined
            }
        ]);
    });

    it("calls dashboard, sponsor, build, and contribution endpoints with expected payloads", async () => {
        const calls: { method?: string; url?: string; params?: unknown; data?: unknown }[] = [];
        csBackend.defaults.adapter = async (config) => {
            calls.push({
                method: config.method,
                url: config.url,
                params: config.params,
                data: typeof config.data === "string" ? JSON.parse(config.data) : config.data
            });
            return { config, status: 200, statusText: "OK", headers: {}, data: {} };
        };

        await getDashboardOverviewAsync("token", 30);
        await querySponsorInfoAsync("token", "user@corona.studio");
        await setUserAsSponsorAsync("token", "user@corona.studio");
        await getAdminBuildsAsync("token");
        await setBuildPublishedAsync(
            "token",
            {
                id: "b1",
                branch: "stable",
                channel: 0,
                releaseDate: "2026-01-01",
                releaseNote: "note",
                fileHash: "abc",
                isPublished: false,
                framework: "net10.0-osx",
                runtime: "osx-arm64"
            },
            true
        );
        await refreshBuildCacheAsync("token");
        await getPendingContributionsAsync("token");

        expect(calls).toEqual([
            { method: "get", url: "/Admin/dashboard/overview", params: { days: 30 }, data: undefined },
            { method: "get", url: "/Admin/sponsor/userInfo", params: { email: "user@corona.studio" }, data: undefined },
            { method: "put", url: "/Admin/sponsor/set", params: undefined, data: { email: "user@corona.studio" } },
            { method: "get", url: "/Admin/builds", params: undefined, data: undefined },
            {
                method: "post",
                url: "/Admin/builds/published",
                params: undefined,
                data: {
                    id: "b1",
                    isPublished: true,
                    fileHash: "abc",
                    branch: "stable",
                    framework: "net10.0-osx",
                    runtime: "osx-arm64",
                    releaseDate: "2026-01-01"
                }
            },
            { method: "post", url: "/Admin/builds/cache/refresh", params: undefined, data: {} },
            { method: "get", url: "/Admin/contributions", params: undefined, data: undefined }
        ]);
    });
});
