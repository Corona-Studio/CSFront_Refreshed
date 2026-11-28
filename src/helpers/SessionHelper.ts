import type { JwtPayload } from "jwt-decode";
import { jwtDecode } from "jwt-decode";

import {
    StoredAccountEmail,
    StoredAuthEmail,
    StoredAuthExpired,
    StoredAuthPassword,
    StoredAuthToken,
    StoredAuthUserId,
    StoredAuthUserName,
    getStorageItemAsync
} from "@/helpers/StorageHelper";
import localForage from "@/lib/storage";
import type { RawLoginResponse } from "@/requests/LxAuthRequests";
import { checkUserIsPaidAsync } from "@/requests/LxUserRequests";

export const JwtRoleKey = "http://schemas.microsoft.com/ws/2008/06/identity/claims/role";

export interface ValidateSessionOptions {
    resetOnInvalid?: boolean;
}

export interface SessionValidationResult {
    isAuthenticated: boolean;
    isAdmin: boolean;
    isPaid: boolean;
    token: string | null;
}

const credentialKeys = [
    StoredAccountEmail,
    StoredAuthEmail,
    StoredAuthPassword,
    StoredAuthToken,
    StoredAuthExpired,
    StoredAuthUserName,
    StoredAuthUserId
] as const;

const invalidSessionResult: SessionValidationResult = {
    isAuthenticated: false,
    isAdmin: false,
    isPaid: false,
    token: null
};

function generalChecks(token: string | null, expireDate: string | null): token is string {
    if (!token || !expireDate) {
        return false;
    }

    const expiration = Date.parse(expireDate);
    return Number.isFinite(expiration) && expiration > Date.now();
}

export function hasAdminRole(token: string | null | undefined): boolean {
    if (!token) return false;

    try {
        const roles = jwtDecode<JwtPayload & Record<string, unknown>>(token)[JwtRoleKey];
        const values = Array.isArray(roles) ? roles : [roles];
        return values.includes("admin");
    } catch {
        return false;
    }
}

export async function getAccountEmailAsync(): Promise<string | null> {
    const accountEmail = await getStorageItemAsync(StoredAccountEmail);
    if (accountEmail) return accountEmail;

    // Sessions created before ACCOUNT_EMAIL existed stored the account email in AUTH_EMAIL.
    const previousValue = await getStorageItemAsync(StoredAuthEmail);
    return previousValue?.includes("@") ? previousValue : null;
}

export function clearOldLocalStorageInfo(): void {
    if (typeof localStorage === "undefined") return;
    credentialKeys.forEach((key) => localStorage.removeItem(key));
}

export async function clearForageStorageAsync(): Promise<void> {
    await Promise.all(credentialKeys.map((key) => localForage.removeItem(key)));
}

export async function clearSessionAsync(): Promise<void> {
    await clearForageStorageAsync();
    if (typeof sessionStorage !== "undefined") {
        credentialKeys.forEach((key) => sessionStorage.removeItem(key));
    }
    clearOldLocalStorageInfo();
}

export async function saveSessionAsync(response: RawLoginResponse, email: string, persistent: boolean): Promise<void> {
    await clearSessionAsync();

    const values = new Map<string, string>([
        [StoredAuthEmail, email],
        [StoredAuthToken, response.token],
        [StoredAuthExpired, new Date(response.expiration).toISOString()],
        [StoredAuthUserName, response.username],
        [StoredAuthUserId, response.id]
    ]);
    if (response.email?.trim()) values.set(StoredAccountEmail, response.email.trim());

    if (persistent) {
        await Promise.all([...values].map(([key, value]) => localForage.setItem(key, value)));
        return;
    }

    if (typeof sessionStorage !== "undefined") {
        values.forEach((value, key) => sessionStorage.setItem(key, value));
    }
}

/**
 * Validates the stored session against the server at most once (`/User/isPaid`).
 * When `resetOnInvalid` is true (default), expired or server-rejected sessions are cleared.
 * Transient server/network errors throw without clearing stored credentials.
 */
export async function validateSessionAsync(options: ValidateSessionOptions = {}): Promise<SessionValidationResult> {
    const { resetOnInvalid = true } = options;

    if (resetOnInvalid) {
        clearOldLocalStorageInfo();
    }

    const [token, expireDate] = await Promise.all([
        getStorageItemAsync(StoredAuthToken),
        getStorageItemAsync(StoredAuthExpired)
    ]);

    if (!generalChecks(token, expireDate)) {
        if (resetOnInvalid) await clearSessionAsync();
        return { ...invalidSessionResult };
    }

    // Read current account state; JWT expiry alone cannot detect bans or new grants.
    const response = await checkUserIsPaidAsync(token);
    const status = response?.status ?? 0;
    if ([401, 403, 423].includes(status)) {
        if (resetOnInvalid) await clearSessionAsync();
        return { ...invalidSessionResult };
    }
    if (status !== 200) throw new Error("Unable to validate account session");

    return {
        isAuthenticated: true,
        isAdmin: hasAdminRole(token),
        isPaid: Boolean(response.response),
        token
    };
}

// Check if the User session is valid
// Side effect: It will reset the storage when session is invalid
export async function isUserSessionValidAsync(): Promise<boolean> {
    const session = await validateSessionAsync({ resetOnInvalid: true });
    return session.isAuthenticated;
}

// Check if the Admin session is valid
// Side effect: Resets storage when session is invalid only if `isResetCredentials` is true
export async function isAdminSessionValidAsync(isResetCredentials: boolean): Promise<boolean> {
    const session = await validateSessionAsync({ resetOnInvalid: isResetCredentials });
    if (!session.isAuthenticated || !session.token) return false;

    try {
        const roles = jwtDecode<JwtPayload & Record<string, unknown>>(session.token)[JwtRoleKey];
        const values = Array.isArray(roles) ? roles : [roles];
        return values.includes("admin");
    } catch {
        if (isResetCredentials) await clearSessionAsync();
        return false;
    }
}
