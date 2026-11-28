import { afterEach, expect, it } from "vitest";

import {
    resetAdminUserAvatarAsync,
    setAdminUserLoginBanAsync,
    transferAdminUserRedemptionsAsync
} from "@/requests/AdminRequests";
import { csBackend, isSuccessfulResponse } from "@/requests/ApiConstants";

const originalAdapter = csBackend.defaults.adapter;
afterEach(() => {
    csBackend.defaults.adapter = originalAdapter;
});

it("uses the admin-only avatar reset endpoint and accepts an empty 204 response", async () => {
    csBackend.defaults.adapter = async (config) => {
        expect(config.url).toBe("/Admin/users/user%2Fid/avatar/reset");
        expect(config.method).toBe("post");
        expect(config.headers.Authorization).toBe("Bearer admin-token");
        return { config, status: 204, statusText: "", headers: {}, data: "" };
    };
    expect(isSuccessfulResponse(await resetAdminUserAvatarAsync("admin-token", "user/id"))).toBe(true);
});

it.each([true, false])("sets login ban to %s independently from contribution bans", async (isLoginBanned) => {
    csBackend.defaults.adapter = async (config) => {
        expect(config.url).toBe("/Admin/users/user/login-ban");
        expect(config.method).toBe("patch");
        expect(typeof config.data).toBe("string");
        if (typeof config.data !== "string") throw new Error("Expected JSON string payload");
        expect(JSON.parse(config.data)).toEqual({ isLoginBanned });
        expect(config.headers.Authorization).toBe("Bearer admin-token");
        return { config, status: 200, statusText: "", headers: {}, data: { id: "user", isLoginBanned } };
    };
    const result = await setAdminUserLoginBanAsync("admin-token", "user", isLoginBanned);
    expect(result.response?.isLoginBanned).toBe(isLoginBanned);
});

it("transfers redemptions with an explicit target account and admin authentication", async () => {
    csBackend.defaults.adapter = async (config) => {
        expect(config.url).toBe("/Admin/users/old%2Fid/redemptions/transfer");
        expect(config.method).toBe("post");
        expect(typeof config.data).toBe("string");
        if (typeof config.data !== "string") throw new Error("Expected JSON string payload");
        expect(JSON.parse(config.data)).toEqual({ targetUserId: "new-id" });
        expect(config.headers.Authorization).toBe("Bearer admin-token");
        return { config, status: 200, statusText: "", headers: {}, data: { transferredCount: 2 } };
    };
    expect(
        (await transferAdminUserRedemptionsAsync("admin-token", "old/id", "new-id")).response?.transferredCount
    ).toBe(2);
});
