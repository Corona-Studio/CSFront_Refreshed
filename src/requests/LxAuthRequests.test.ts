import { afterEach, describe, expect, it } from "vitest";

import { csBackend } from "@/requests/ApiConstants";
import {
    StoredAccountEmail,
    StoredAuthEmail,
    StoredAuthExpired,
    StoredAuthPassword,
    StoredAuthToken,
    StoredAuthUserId,
    StoredAuthUserName,
    StoredPasswordResetEmail,
    StoredRegistrationVerification,
    confirmPasswordResetAsync,
    loginAsync,
    registerAsync,
    requestPasswordResetAsync,
    startVerificationAsync
} from "@/requests/LxAuthRequests";

const originalAdapter = csBackend.defaults.adapter;
afterEach(() => {
    csBackend.defaults.adapter = originalAdapter;
});

describe("LxAuthRequests", () => {
    it("preserves all re-exported auth storage keys", () => {
        expect(StoredAuthEmail).toBe("AUTH_EMAIL");
        expect(StoredAccountEmail).toBe("ACCOUNT_EMAIL");
        expect(StoredAuthPassword).toBe("AUTH_PASSWORD");
        expect(StoredAuthToken).toBe("AUTH_TOKEN");
        expect(StoredAuthExpired).toBe("AUTH_EXPIRED");
        expect(StoredAuthUserName).toBe("AUTH_USERNAME");
        expect(StoredAuthUserId).toBe("AUTH_USERID");
        expect(StoredRegistrationVerification).toBe("REGISTER_VERIFICATION");
        expect(StoredPasswordResetEmail).toBe("PASSWORD_RESET_EMAIL");
    });

    it("posts payloads to all auth endpoints and forwards AbortSignal", async () => {
        const controller = new AbortController();
        const calls: { method?: string; url?: string; data?: unknown; signal?: unknown }[] = [];
        csBackend.defaults.adapter = async (config) => {
            calls.push({
                method: config.method,
                url: config.url,
                data: typeof config.data === "string" ? JSON.parse(config.data) : config.data,
                signal: config.signal
            });
            return { config, status: 200, statusText: "OK", headers: {}, data: { succeeded: true } };
        };

        await loginAsync({ email: "a@b.c", password: "pw" }, { signal: controller.signal });
        await startVerificationAsync({ email: "a@b.c", password: "pw" });
        await registerAsync({ username: "player1", password: "pw", turnstileToken: "cf-tok" });
        await requestPasswordResetAsync("a@b.c");
        await confirmPasswordResetAsync({ email: "a@b.c", code: "123456", newPassword: "NewPassword1!" });

        expect(calls).toEqual([
            {
                method: "post",
                url: "/User/login",
                data: { email: "a@b.c", password: "pw" },
                signal: controller.signal
            },
            {
                method: "post",
                url: "/User/verification/start",
                data: { email: "a@b.c", password: "pw" },
                signal: undefined
            },
            {
                method: "post",
                url: "/User/register",
                data: { username: "player1", password: "pw", turnstileToken: "cf-tok" },
                signal: undefined
            },
            {
                method: "post",
                url: "/User/password/reset/request",
                data: { email: "a@b.c" },
                signal: undefined
            },
            {
                method: "post",
                url: "/User/password/reset/confirm",
                data: { email: "a@b.c", code: "123456", newPassword: "NewPassword1!" },
                signal: undefined
            }
        ]);
    });
});
