/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    JwtRoleKey,
    clearSessionAsync,
    getAccountEmailAsync,
    hasAdminRole,
    isAdminSessionValidAsync,
    isUserSessionValidAsync,
    saveSessionAsync,
    validateSessionAsync
} from "@/helpers/SessionHelper";
import {
    StoredAccountEmail,
    StoredAuthEmail,
    StoredAuthExpired,
    StoredAuthPassword,
    StoredAuthToken,
    StoredAuthUserId,
    StoredAuthUserName
} from "@/helpers/StorageHelper";
import type { RawLoginResponse } from "@/requests/LxAuthRequests";

const state = vi.hoisted(() => ({
    check: vi.fn(),
    store: new Map<string, string>(),
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn()
}));

vi.mock("@/lib/storage", () => ({
    default: {
        getItem: state.getItem,
        setItem: state.setItem,
        removeItem: state.removeItem
    }
}));
vi.mock("@/requests/LxUserRequests", () => ({ checkUserIsPaidAsync: state.check }));

function createJwt(payload: Record<string, unknown>): string {
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
    return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.sig`;
}

const adminJwt = createJwt({ [JwtRoleKey]: "admin" });
const multiRoleAdminJwt = createJwt({ [JwtRoleKey]: ["user", "admin"] });
const regularUserJwt = createJwt({ [JwtRoleKey]: "user" });

function createLoginResponse(overrides: Partial<RawLoginResponse> = {}): RawLoginResponse {
    return {
        username: "steve",
        email: " steve@corona.studio ",
        id: "user-42",
        isPaid: true,
        branch: "stable",
        channel: 0,
        token: regularUserJwt,
        expiration: new Date(Date.now() + 60_000).toISOString(),
        ...overrides
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    state.store.clear();
    state.getItem.mockImplementation(async (key: string) => state.store.get(key) ?? null);
    state.setItem.mockImplementation(async (key: string, value: string) => {
        state.store.set(key, value);
        return value;
    });
    state.removeItem.mockImplementation(async (key: string) => {
        state.store.delete(key);
    });
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem(StoredAuthToken, regularUserJwt);
    sessionStorage.setItem(StoredAuthExpired, new Date(Date.now() + 60_000).toISOString());
});

describe("hasAdminRole", () => {
    it("returns true for single and array admin role claims", () => {
        expect(hasAdminRole(adminJwt)).toBe(true);
        expect(hasAdminRole(multiRoleAdminJwt)).toBe(true);
    });

    it.each([
        null,
        undefined,
        "",
        "not-a-jwt",
        regularUserJwt,
        createJwt({}),
        createJwt({ [JwtRoleKey]: ["user", "reviewer"] }),
        createJwt({ [JwtRoleKey]: "Admin" })
    ])("returns false for non-admin or invalid token %s", (token) => {
        expect(hasAdminRole(token)).toBe(false);
    });
});

describe("saveSessionAsync and clearSessionAsync", () => {
    it("saves persistent sessions into IndexedDB and clears prior sessionStorage/localStorage values", async () => {
        sessionStorage.setItem(StoredAuthToken, "old-session-token");
        localStorage.setItem(StoredAuthPassword, "legacy-password");

        await saveSessionAsync(createLoginResponse(), "login@corona.studio", true);

        expect(sessionStorage.getItem(StoredAuthToken)).toBeNull();
        expect(localStorage.getItem(StoredAuthPassword)).toBeNull();
        expect(state.store.get(StoredAuthEmail)).toBe("login@corona.studio");
        expect(state.store.get(StoredAccountEmail)).toBe("steve@corona.studio");
        expect(state.store.get(StoredAuthToken)).toBe(regularUserJwt);
        expect(state.store.get(StoredAuthUserName)).toBe("steve");
        expect(state.store.get(StoredAuthUserId)).toBe("user-42");
        expect(state.store.get(StoredAuthExpired)).toBeTruthy();
    });

    it("saves non-persistent sessions into sessionStorage and omits blank account email", async () => {
        state.store.set(StoredAuthToken, "old-forage-token");

        await saveSessionAsync(createLoginResponse({ email: "   " }), "steve", false);

        expect(state.store.has(StoredAuthToken)).toBe(false);
        expect(sessionStorage.getItem(StoredAuthEmail)).toBe("steve");
        expect(sessionStorage.getItem(StoredAccountEmail)).toBeNull();
        expect(sessionStorage.getItem(StoredAuthToken)).toBe(regularUserJwt);
        expect(sessionStorage.getItem(StoredAuthUserName)).toBe("steve");
        expect(sessionStorage.getItem(StoredAuthUserId)).toBe("user-42");
    });

    it("clears all credential keys from localForage, sessionStorage, and localStorage", async () => {
        state.store.set(StoredAuthToken, "forage-token");
        sessionStorage.setItem(StoredAuthUserName, "steve");
        localStorage.setItem(StoredAuthEmail, "legacy@corona.studio");

        await clearSessionAsync();

        expect(state.store.size).toBe(0);
        expect(sessionStorage.getItem(StoredAuthToken)).toBeNull();
        expect(sessionStorage.getItem(StoredAuthUserName)).toBeNull();
        expect(localStorage.getItem(StoredAuthEmail)).toBeNull();
    });
});

describe("getAccountEmailAsync", () => {
    it("prefers StoredAccountEmail when present", async () => {
        sessionStorage.setItem(StoredAccountEmail, "account@corona.studio");
        sessionStorage.setItem(StoredAuthEmail, "other@corona.studio");
        expect(await getAccountEmailAsync()).toBe("account@corona.studio");
    });

    it("falls back to StoredAuthEmail when it contains an @ sign", async () => {
        sessionStorage.setItem(StoredAuthEmail, "legacy@corona.studio");
        expect(await getAccountEmailAsync()).toBe("legacy@corona.studio");
    });

    it("returns null when StoredAuthEmail is a plain username without @", async () => {
        sessionStorage.setItem(StoredAuthEmail, "minecraft_player");
        expect(await getAccountEmailAsync()).toBeNull();
    });
});

describe("validateSessionAsync", () => {
    it("validates with a single /User/isPaid call and returns full session status", async () => {
        sessionStorage.setItem(StoredAuthToken, adminJwt);
        state.check.mockResolvedValue({ status: 200, response: true });

        const result = await validateSessionAsync();

        expect(state.check).toHaveBeenCalledTimes(1);
        expect(state.check).toHaveBeenCalledWith(adminJwt);
        expect(result).toEqual({
            isAuthenticated: true,
            isAdmin: true,
            isPaid: true,
            token: adminJwt
        });
    });

    it("returns unauthenticated without calling the server when the token is expired", async () => {
        sessionStorage.setItem(StoredAuthExpired, new Date(Date.now() - 1_000).toISOString());

        const result = await validateSessionAsync();

        expect(state.check).not.toHaveBeenCalled();
        expect(result).toEqual({ isAuthenticated: false, isAdmin: false, isPaid: false, token: null });
        expect(sessionStorage.getItem(StoredAuthToken)).toBeNull();
    });

    it("preserves credentials when resetOnInvalid is false and server rejects the session", async () => {
        localStorage.setItem(StoredAuthEmail, "keep@corona.studio");
        state.check.mockResolvedValue({ status: 401 });

        const result = await validateSessionAsync({ resetOnInvalid: false });

        expect(result).toEqual({ isAuthenticated: false, isAdmin: false, isPaid: false, token: null });
        expect(sessionStorage.getItem(StoredAuthToken)).toBe(regularUserJwt);
        expect(localStorage.getItem(StoredAuthEmail)).toBe("keep@corona.studio");
        expect(state.removeItem).not.toHaveBeenCalled();
    });
});

describe("server session validation", () => {
    it.each([401, 403, 423])("clears stale credentials when the server rejects the session with %s", async (status) => {
        state.check.mockResolvedValue({ status });
        expect(await isUserSessionValidAsync()).toBe(false);
        expect(sessionStorage.getItem(StoredAuthToken)).toBeNull();
        expect(state.removeItem).toHaveBeenCalledWith(StoredAuthToken);
    });

    it("checks the server even while the JWT has not expired", async () => {
        state.check.mockResolvedValue({ status: 200, response: false });
        expect(await isUserSessionValidAsync()).toBe(true);
        expect(state.check).toHaveBeenCalledTimes(1);
        expect(state.check).toHaveBeenCalledWith(regularUserJwt);
    });

    it("does not erase credentials on a transient server failure", async () => {
        state.check.mockResolvedValue({ status: 500 });
        await expect(isUserSessionValidAsync()).rejects.toThrow("Unable to validate account session");
        expect(sessionStorage.getItem(StoredAuthToken)).toBe(regularUserJwt);
    });

    it("rejects an admin check without clearing credentials when isResetCredentials is false", async () => {
        sessionStorage.setItem(StoredAuthToken, adminJwt);
        state.check.mockResolvedValue({ status: 401 });

        expect(await isAdminSessionValidAsync(false)).toBe(false);
        expect(state.check).toHaveBeenCalledTimes(1);
        expect(sessionStorage.getItem(StoredAuthToken)).toBe(adminJwt);
        expect(state.removeItem).not.toHaveBeenCalled();
    });

    it("clears credentials on rejected admin check when isResetCredentials is true", async () => {
        sessionStorage.setItem(StoredAuthToken, adminJwt);
        state.check.mockResolvedValue({ status: 401 });

        expect(await isAdminSessionValidAsync(true)).toBe(false);
        expect(sessionStorage.getItem(StoredAuthToken)).toBeNull();
        expect(state.removeItem).toHaveBeenCalledWith(StoredAuthToken);
    });

    it("approves valid admin JWT with a single /User/isPaid call", async () => {
        sessionStorage.setItem(StoredAuthToken, adminJwt);
        state.check.mockResolvedValue({ status: 200, response: true });

        expect(await isAdminSessionValidAsync(false)).toBe(true);
        expect(state.check).toHaveBeenCalledTimes(1);
    });

    it("rejects a valid non-admin user without clearing their credentials even when isResetCredentials is true", async () => {
        state.check.mockResolvedValue({ status: 200, response: false });

        expect(await isAdminSessionValidAsync(true)).toBe(false);
        expect(sessionStorage.getItem(StoredAuthToken)).toBe(regularUserJwt);
        expect(state.removeItem).not.toHaveBeenCalled();
    });

    it("handles malformed JWT in isAdminSessionValidAsync according to isResetCredentials", async () => {
        sessionStorage.setItem(StoredAuthToken, "malformed-token");
        state.check.mockResolvedValue({ status: 200, response: false });

        expect(await isAdminSessionValidAsync(false)).toBe(false);
        expect(sessionStorage.getItem(StoredAuthToken)).toBe("malformed-token");

        expect(await isAdminSessionValidAsync(true)).toBe(false);
        expect(sessionStorage.getItem(StoredAuthToken)).toBeNull();
    });
});
