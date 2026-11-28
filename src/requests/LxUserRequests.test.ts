import { afterEach, describe, expect, it } from "vitest";

import { csBackend } from "@/requests/ApiConstants";
import {
    checkUserIsPaidAsync,
    getCurrentVerificationAsync,
    getUserAllDevicesAsync,
    getUserCurrentChannelAsync,
    redeemAsync,
    revokeUserAccountAsync
} from "@/requests/LxUserRequests";

const originalAdapter = csBackend.defaults.adapter;
afterEach(() => {
    csBackend.defaults.adapter = originalAdapter;
});

describe("LxUserRequests", () => {
    it("uses leading slash and URL encoding in redeemAsync", async () => {
        const controller = new AbortController();
        csBackend.defaults.adapter = async (config) => {
            expect(config.method).toBe("get");
            expect(config.url).toBe("/Afdian/redeem/order%2F123%3Fa%3D1");
            expect(config.headers.Authorization).toBe("Bearer user-token");
            expect(config.signal).toBe(controller.signal);
            return { config, status: 200, statusText: "OK", headers: {}, data: "ok" };
        };

        const result = await redeemAsync("order/123?a=1", "user-token", { signal: controller.signal });
        expect(result).toEqual({ status: 200, response: "ok" });
    });

    it("calls user channel, devices, isPaid, verification, and revoke endpoints with bearer auth", async () => {
        const calls: { method?: string; url?: string; auth?: unknown }[] = [];
        csBackend.defaults.adapter = async (config) => {
            calls.push({ method: config.method, url: config.url, auth: config.headers.Authorization });
            return { config, status: 200, statusText: "OK", headers: {}, data: true };
        };

        await getUserCurrentChannelAsync("tok");
        await getUserAllDevicesAsync("tok");
        await checkUserIsPaidAsync("tok");
        await getCurrentVerificationAsync("tok");
        await revokeUserAccountAsync("tok");

        expect(calls).toEqual([
            { method: "get", url: "/Build/user/channel/current", auth: "Bearer tok" },
            { method: "get", url: "/Device/fetch/all", auth: "Bearer tok" },
            { method: "get", url: "/User/isPaid", auth: "Bearer tok" },
            { method: "post", url: "/User/verification/current", auth: "Bearer tok" },
            { method: "delete", url: "/User/revoke", auth: "Bearer tok" }
        ]);
    });
});
