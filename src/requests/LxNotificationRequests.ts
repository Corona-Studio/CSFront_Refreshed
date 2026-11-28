import { ApiError, type RequestOptions, getAsync, isSuccessfulResponse } from "@/requests/ApiConstants";

export interface LauncherNotification {
    id: string;
    title: string;
    content: string;
    author: string;
    publishDate: string;
}

export async function getLauncherNotificationsAsync(options?: RequestOptions): Promise<LauncherNotification[]> {
    const response = await getAsync<LauncherNotification[]>("/Notification", {
        params: { limit: 20 },
        ...(options?.signal ? { signal: options.signal } : {})
    });
    if (!isSuccessfulResponse(response) || !Array.isArray(response.response)) {
        throw new ApiError("Failed to load launcher notifications", response.status, response.response);
    }

    return response.response.filter((notification) => !notification.author.endsWith("_CONNECTX_ADM"));
}
