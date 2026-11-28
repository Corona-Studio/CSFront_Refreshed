import localForage from "@/lib/storage";

export const I18NLangKey = "I18N_LANG_KEY";
export const StoredAuthEmail = "AUTH_EMAIL";
export const StoredAccountEmail = "ACCOUNT_EMAIL";
export const StoredAuthPassword = "AUTH_PASSWORD";
export const StoredAuthToken = "AUTH_TOKEN";
export const StoredAuthExpired = "AUTH_EXPIRED";
export const StoredAuthUserName = "AUTH_USERNAME";
export const StoredAuthUserId = "AUTH_USERID";
export const StoredRegistrationVerification = "REGISTER_VERIFICATION";
export const StoredPasswordResetEmail = "PASSWORD_RESET_EMAIL";

export async function getStorageItemAsync(key: string): Promise<string | null> {
    if (typeof window === "undefined") return null;

    const localForageValue = await localForage.getItem<string>(key);
    if (localForageValue) return localForageValue;

    // User didn't opt into persistent credentials; fall back to session storage.
    if (typeof sessionStorage === "undefined") return null;
    return sessionStorage.getItem(key);
}

export async function getAuthTokenAsync(): Promise<string> {
    return (await getStorageItemAsync(StoredAuthToken)) ?? "";
}
