import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    I18NLangKey,
    StoredAccountEmail,
    StoredAuthEmail,
    StoredAuthExpired,
    StoredAuthPassword,
    StoredAuthToken,
    StoredAuthUserId,
    StoredAuthUserName,
    StoredPasswordResetEmail,
    StoredRegistrationVerification,
    getAuthTokenAsync,
    getStorageItemAsync
} from "@/helpers/StorageHelper";

const state = vi.hoisted(() => ({
    getItem: vi.fn()
}));

vi.mock("@/lib/storage", () => ({
    default: {
        getItem: state.getItem
    }
}));

describe("StorageHelper", () => {
    let sessionValues: Map<string, string>;

    beforeEach(() => {
        vi.clearAllMocks();
        sessionValues = new Map();
        state.getItem.mockResolvedValue(null);
        vi.stubGlobal("window", {});
        vi.stubGlobal("sessionStorage", {
            getItem: (key: string) => sessionValues.get(key) ?? null
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("preserves all legacy storage key constants", () => {
        expect(I18NLangKey).toBe("I18N_LANG_KEY");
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

    it("returns null safely on the server when window is undefined", async () => {
        vi.stubGlobal("window", undefined);
        vi.stubGlobal("sessionStorage", undefined);

        expect(await getStorageItemAsync(StoredAuthToken)).toBeNull();
        expect(await getAuthTokenAsync()).toBe("");
        expect(state.getItem).not.toHaveBeenCalled();
    });

    it("returns null safely when sessionStorage is undefined", async () => {
        vi.stubGlobal("sessionStorage", undefined);

        expect(await getStorageItemAsync(StoredAuthToken)).toBeNull();
        expect(await getAuthTokenAsync()).toBe("");
    });

    it("prefers localForage over sessionStorage when both contain a value", async () => {
        state.getItem.mockResolvedValue("persisted-token");
        sessionValues.set(StoredAuthToken, "session-token");

        expect(await getStorageItemAsync(StoredAuthToken)).toBe("persisted-token");
        expect(await getAuthTokenAsync()).toBe("persisted-token");
    });

    it("falls back to sessionStorage when localForage has no value", async () => {
        state.getItem.mockResolvedValue(null);
        sessionValues.set(StoredAuthToken, "session-token");

        expect(await getStorageItemAsync(StoredAuthToken)).toBe("session-token");
        expect(await getAuthTokenAsync()).toBe("session-token");
    });

    it("returns empty string from getAuthTokenAsync when no token is stored", async () => {
        expect(await getAuthTokenAsync()).toBe("");
    });
});
