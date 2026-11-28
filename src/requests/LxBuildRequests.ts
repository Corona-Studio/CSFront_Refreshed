import { type RequestOptions, getAsync } from "@/requests/ApiConstants";

export interface LauncherRawBuildModel {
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

export async function getAllStableBuildsAsync(options?: RequestOptions): Promise<LauncherRawBuildModel[] | undefined> {
    const result = await getAsync<LauncherRawBuildModel[]>(
        "/Build/get/latest/all/stable",
        options?.signal ? { signal: options.signal } : {}
    );
    return result.status === 200 && Array.isArray(result.response) && result.response.length > 0
        ? result.response
        : undefined;
}
