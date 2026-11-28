import type IResponse from "@/interfaces/IResponse";
import {
    type RequestOptions,
    buildHeader,
    deleteAsync,
    getAsync,
    patchAsync,
    postAsync,
    putAsync
} from "@/requests/ApiConstants";

export interface DashboardDistribution {
    key: string;
    count: number;
}

export interface DashboardLoginDay {
    date: string;
    succeeded: number;
    failed: number;
}

export interface AdminDashboardOverview {
    generatedAt: string;
    timeZone: string;
    days: number;
    metrics: DashboardDistribution[];
    loginTrend: DashboardLoginDay[];
    accountDistribution: DashboardDistribution[];
    buildRuntimes: DashboardDistribution[];
    pendingContributions: DashboardDistribution[];
    loginHours?: { hour: number; succeeded: number; failed: number }[];
    acceptedContributionTrend?: { date: string; count: number }[];
}

export interface UserSponsorInfo {
    userName: string;
    email: string | null;
    id: string;
    isPaid: boolean;
    orderNumber?: string | null;
    redeemTime?: string | null;
}

export interface AdminBuildInfo {
    id: string;
    branch: string;
    channel: number;
    releaseDate: string;
    releaseNote: string;
    fileHash: string;
    isPublished: boolean;
    framework: string;
    runtime: string;
}

export interface BuildCacheRefreshResult {
    buildCount: number;
}

export enum AdminUserType {
    User,
    Reader,
    Reviewer,
    ProjectManager,
    Admin
}

export interface AdminUserInfo {
    id: string;
    userName: string;
    email: string | null;
    userType: AdminUserType;
    isPaid: boolean;
    qqVerified: boolean;
    isLockedOut: boolean;
    isLoginBanned: boolean;
}

export interface AdminRedemptionTransferResult {
    source: AdminUserInfo;
    target: AdminUserInfo;
    transferredCount: number;
}

export interface PagedResult<T> {
    items: T[];
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
}

export interface AdminNotificationInfo {
    id: string;
    title: string;
    content: string;
    author: string;
    publishDate: string;
}

export interface NotificationWriteRequest {
    title: string;
    content: string;
    author: string;
}

export interface PendingContributionSummary {
    id: string;
    originalName: string;
    translatedName?: string;
    contributionCount: number;
    rating: number;
}

export interface UserContributionBase {
    id: string;
    userId: string;
    userName: string;
    thirdPartyTranslateRecordId: string;
}

export interface UserContributedTranslation extends UserContributionBase {
    translatedName?: string;
}

export interface UserContributedLink extends UserContributionBase {
    link?: string;
}

export interface UserContributedTag extends UserContributionBase {
    value?: string;
}

export interface ThirdPartyInfoRatingRecord {
    id: string;
    userId: string;
    userName: string;
    thirdPartyInfoId: string;
    rate: number;
}

export interface PendingContributionDetail {
    resourceId: string;
    originalName: string;
    translatedName?: string;
    links: UserContributedLink[];
    tags: UserContributedTag[];
    translations: UserContributedTranslation[];
    ratings: ThirdPartyInfoRatingRecord[];
    rating: number;
}

export interface AcceptContributionRequest {
    translatedName: string;
    link?: string;
    tags: string[];
}

function getAdminPageAsync<T>(
    endpoint: string,
    token: string,
    search: string,
    page: number,
    pageSize: number,
    options?: RequestOptions
): Promise<IResponse<PagedResult<T>>> {
    return getAsync<PagedResult<T>>(
        endpoint,
        buildHeader(token, undefined, { search: search || undefined, page, pageSize }, options?.signal)
    );
}

export function getDashboardOverviewAsync(
    token: string,
    days: number,
    options?: RequestOptions
): Promise<IResponse<AdminDashboardOverview>> {
    return getAsync<AdminDashboardOverview>(
        "/Admin/dashboard/overview",
        buildHeader(token, undefined, { days }, options?.signal)
    );
}

export function querySponsorInfoAsync(
    token: string,
    email: string,
    options?: RequestOptions
): Promise<IResponse<UserSponsorInfo>> {
    return getAsync<UserSponsorInfo>(
        "/Admin/sponsor/userInfo",
        buildHeader(token, undefined, { email }, options?.signal)
    );
}

export function setUserAsSponsorAsync(
    token: string,
    email: string,
    options?: RequestOptions
): Promise<IResponse<UserSponsorInfo>> {
    return putAsync<UserSponsorInfo>(
        "/Admin/sponsor/set",
        { email },
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function getSponsorUsersAsync(
    token: string,
    search: string,
    page: number,
    pageSize: number,
    options?: RequestOptions
): Promise<IResponse<PagedResult<UserSponsorInfo>>> {
    return getAdminPageAsync<UserSponsorInfo>("/Admin/sponsor/users", token, search, page, pageSize, options);
}

export function getAdminBuildsAsync(token: string, options?: RequestOptions): Promise<IResponse<AdminBuildInfo[]>> {
    return getAsync<AdminBuildInfo[]>("/Admin/builds", buildHeader(token, undefined, undefined, options?.signal));
}

export function downloadAdminBuildAsync(
    token: string,
    buildId: string,
    options?: RequestOptions
): Promise<IResponse<Blob>> {
    return getAsync<Blob>(`/Admin/builds/${encodeURIComponent(buildId)}/download`, {
        ...buildHeader(token, undefined, undefined, options?.signal),
        responseType: "blob",
        timeout: 0
    });
}

export function setBuildPublishedAsync(
    token: string,
    build: AdminBuildInfo,
    isPublished: boolean,
    options?: RequestOptions
): Promise<IResponse<AdminBuildInfo>> {
    return postAsync<AdminBuildInfo>(
        "/Admin/builds/published",
        {
            id: build.id,
            isPublished,
            fileHash: build.fileHash,
            branch: build.branch,
            framework: build.framework,
            runtime: build.runtime,
            releaseDate: build.releaseDate
        },
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function refreshBuildCacheAsync(
    token: string,
    options?: RequestOptions
): Promise<IResponse<BuildCacheRefreshResult>> {
    return postAsync<BuildCacheRefreshResult>(
        "/Admin/builds/cache/refresh",
        {},
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function getAdminUsersAsync(
    token: string,
    search: string,
    page: number,
    pageSize: number,
    options?: RequestOptions
): Promise<IResponse<PagedResult<AdminUserInfo>>> {
    return getAdminPageAsync<AdminUserInfo>("/Admin/users", token, search, page, pageSize, options);
}

export function updateAdminUserTypeAsync(
    token: string,
    userId: string,
    userType: AdminUserType,
    options?: RequestOptions
): Promise<IResponse<AdminUserInfo>> {
    return patchAsync<AdminUserInfo>(
        `/Admin/users/${encodeURIComponent(userId)}/type`,
        { userType },
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function getAdminNotificationsAsync(
    token: string,
    search: string,
    page: number,
    pageSize: number,
    options?: RequestOptions
): Promise<IResponse<PagedResult<AdminNotificationInfo>>> {
    return getAdminPageAsync<AdminNotificationInfo>("/Admin/notifications", token, search, page, pageSize, options);
}

export function createAdminNotificationAsync(
    token: string,
    request: NotificationWriteRequest,
    options?: RequestOptions
): Promise<IResponse<AdminNotificationInfo>> {
    return postAsync<AdminNotificationInfo>(
        "/Admin/notifications",
        request,
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function updateAdminNotificationAsync(
    token: string,
    id: string,
    request: NotificationWriteRequest,
    options?: RequestOptions
): Promise<IResponse<AdminNotificationInfo>> {
    return putAsync<AdminNotificationInfo>(
        `/Admin/notifications/${encodeURIComponent(id)}`,
        request,
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function deleteAdminNotificationAsync(
    token: string,
    id: string,
    options?: RequestOptions
): Promise<IResponse<unknown>> {
    return deleteAsync<unknown>(
        `/Admin/notifications/${encodeURIComponent(id)}`,
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function getPendingContributionsAsync(
    token: string,
    options?: RequestOptions
): Promise<IResponse<PendingContributionSummary[]>> {
    return getAsync<PendingContributionSummary[]>(
        "/Admin/contributions",
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function getPendingContributionDetailAsync(
    token: string,
    resourceId: string,
    options?: RequestOptions
): Promise<IResponse<PendingContributionDetail>> {
    return getAsync<PendingContributionDetail>(
        `/Admin/contributions/${encodeURIComponent(resourceId)}`,
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function deleteContributionItemAsync(
    token: string,
    resourceType: "translation" | "link" | "tag",
    resourceId: string,
    options?: RequestOptions
): Promise<IResponse<unknown>> {
    return deleteAsync<unknown>(
        `/Admin/contributions/${encodeURIComponent(resourceType)}/${encodeURIComponent(resourceId)}`,
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function banContributionUserAsync(
    token: string,
    userId: string,
    options?: RequestOptions
): Promise<IResponse<unknown>> {
    return postAsync<unknown>(
        `/User/${encodeURIComponent(userId)}/ban`,
        {},
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function acceptContributionAsync(
    token: string,
    resourceId: string,
    request: AcceptContributionRequest,
    options?: RequestOptions
): Promise<IResponse<unknown>> {
    return postAsync<unknown>(
        `/Admin/contributions/${encodeURIComponent(resourceId)}/accept`,
        request,
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function resetAdminUserAvatarAsync(
    token: string,
    userId: string,
    options?: RequestOptions
): Promise<IResponse<unknown>> {
    return postAsync<unknown>(
        `/Admin/users/${encodeURIComponent(userId)}/avatar/reset`,
        {},
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function setAdminUserLoginBanAsync(
    token: string,
    userId: string,
    isLoginBanned: boolean,
    options?: RequestOptions
): Promise<IResponse<AdminUserInfo>> {
    return patchAsync<AdminUserInfo>(
        `/Admin/users/${encodeURIComponent(userId)}/login-ban`,
        { isLoginBanned },
        buildHeader(token, undefined, undefined, options?.signal)
    );
}

export function transferAdminUserRedemptionsAsync(
    token: string,
    sourceUserId: string,
    targetUserId: string,
    options?: RequestOptions
): Promise<IResponse<AdminRedemptionTransferResult>> {
    return postAsync<AdminRedemptionTransferResult>(
        `/Admin/users/${encodeURIComponent(sourceUserId)}/redemptions/transfer`,
        { targetUserId },
        buildHeader(token, undefined, undefined, options?.signal)
    );
}
