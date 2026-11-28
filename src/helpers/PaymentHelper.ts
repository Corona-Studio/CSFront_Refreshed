import { t } from "i18next";

import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import { type RequestOptions, isSuccessfulResponse } from "@/requests/ApiConstants";
import { checkUserIsPaidAsync } from "@/requests/LxUserRequests";

export async function checkIsPaidImpl(options?: RequestOptions): Promise<boolean> {
    const authToken = await getAuthTokenAsync();
    const response = await checkUserIsPaidAsync(authToken, options);
    if (!response || !response.status) throw new Error(t("backendServerError"));
    if (response.status === 404) throw new Error(t("failedToGetIsPaidDescription"));
    if (!isSuccessfulResponse(response) || response.response === undefined) throw new Error(t("backendServerError"));

    return response.response;
}
