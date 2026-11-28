import type IResponse from "@/interfaces/IResponse";
import { type RequestOptions, buildHeader, deleteAsync, getAsync, postAsync } from "@/requests/ApiConstants";
import type { RegistrationVerificationInfo } from "@/requests/LxAuthRequests";

export interface UserChannelInfo {
    branch: string;
    channel: number;
}

export interface UserDeviceInfo {
    id: string;
    userId: string;
    computerName: string;
    processorId: string;
    bios: string;
    mac: string;
}

export function getUserCurrentChannelAsync(
    token: string,
    options?: RequestOptions
): Promise<IResponse<UserChannelInfo>> {
    return getAsync<UserChannelInfo>(
        "/Build/user/channel/current",
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function getUserAllDevicesAsync(token: string, options?: RequestOptions): Promise<IResponse<UserDeviceInfo[]>> {
    return getAsync<UserDeviceInfo[]>("/Device/fetch/all", buildHeader(token, undefined, undefined, options?.signal));
}

export function removeDeviceAsync(
    device: UserDeviceInfo,
    token: string,
    options?: RequestOptions
): Promise<IResponse<string>> {
    return deleteAsync<string>("/Device/remove", buildHeader(token, device, undefined, options?.signal));
}

export function checkUserIsPaidAsync(token: string, options?: RequestOptions): Promise<IResponse<boolean>> {
    return getAsync<boolean>("/User/isPaid", buildHeader(token, undefined, undefined, options?.signal));
}

export function getCurrentVerificationAsync(
    token: string,
    options?: RequestOptions
): Promise<IResponse<RegistrationVerificationInfo>> {
    return postAsync<RegistrationVerificationInfo>(
        "/User/verification/current",
        {},
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function revokeUserAccountAsync(token: string, options?: RequestOptions): Promise<IResponse<string>> {
    return deleteAsync<string>("/User/revoke", buildHeader(token, undefined, undefined, options?.signal));
}

export function redeemAsync(orderNumber: string, token: string, options?: RequestOptions): Promise<IResponse<string>> {
    return getAsync<string>(
        `/Afdian/redeem/${encodeURIComponent(orderNumber)}`,
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function uploadUserAvatarAsync(
    image: Blob,
    token: string,
    options?: RequestOptions
): Promise<IResponse<string>> {
    const form = new FormData();
    form.append("file", image, "avatar.png");
    return postAsync<string>("/Avatar/upload", form, buildHeader(token, undefined, undefined, options?.signal));
}
