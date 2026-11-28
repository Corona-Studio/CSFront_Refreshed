import type { AxiosRequestConfig, AxiosResponse, Method } from "axios";
import axios from "axios";

import type IResponse from "@/interfaces/IResponse";

export const lxBackendUrl = process.env.NEXT_PUBLIC_LX_BACKEND ?? "https://api.corona.studio";

export const csBackend = axios.create({
    baseURL: lxBackendUrl,
    timeout: 15_000,
    headers: {
        Accept: "application/json"
    }
});

export interface RequestOptions {
    signal?: AbortSignal;
}

export class ApiError extends Error {
    readonly status: number;
    readonly response?: unknown;

    constructor(message: string, status: number, response?: unknown) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.response = response;
        Object.setPrototypeOf(this, new.target.prototype);
    }
}

export function buildHeader(
    token: string,
    data?: unknown,
    query?: unknown,
    signal?: AbortSignal
): AxiosRequestConfig<unknown> {
    return {
        headers: {
            Authorization: `Bearer ${token}`
        },
        data,
        params: query,
        ...(signal ? { signal } : {})
    };
}

async function requestAsync<T>(
    method: Method,
    endPoint: string,
    data?: unknown,
    axiosConfig: AxiosRequestConfig<unknown> = {}
): Promise<IResponse<T>> {
    try {
        const response: AxiosResponse<T> = await csBackend.request<T>({
            ...axiosConfig,
            method,
            url: endPoint,
            data: data ?? axiosConfig.data
        });

        return {
            status: response.status,
            response: response.data
        };
    } catch (error) {
        if (axios.isAxiosError(error)) {
            return {
                status: error.response?.status ?? 0,
                message: error.message
            };
        }

        return {
            status: 0,
            message: error instanceof Error ? error.message : "Unknown request error"
        };
    }
}

export function getAsync<T>(endPoint: string, axiosConfig: AxiosRequestConfig<unknown> = {}): Promise<IResponse<T>> {
    return requestAsync<T>("GET", endPoint, undefined, axiosConfig);
}

export function postAsync<T>(
    endPoint: string,
    req: unknown,
    axiosConfig: AxiosRequestConfig<unknown> = {}
): Promise<IResponse<T>> {
    return requestAsync<T>("POST", endPoint, req, axiosConfig);
}

export function putAsync<T>(
    endPoint: string,
    req: unknown,
    axiosConfig: AxiosRequestConfig<unknown> = {}
): Promise<IResponse<T>> {
    return requestAsync<T>("PUT", endPoint, req, axiosConfig);
}

export function patchAsync<T>(
    endPoint: string,
    req: unknown,
    axiosConfig: AxiosRequestConfig<unknown> = {}
): Promise<IResponse<T>> {
    return requestAsync<T>("PATCH", endPoint, req, axiosConfig);
}

export function deleteAsync<T>(endPoint: string, axiosConfig: AxiosRequestConfig<unknown> = {}): Promise<IResponse<T>> {
    return requestAsync<T>("DELETE", endPoint, undefined, axiosConfig);
}

export function isSuccessfulResponse<T>(response: IResponse<T> | undefined): response is IResponse<T> {
    return !!response && response.status >= 200 && response.status < 300;
}

function createResponseError(res: IResponse<unknown> | undefined, fallbackMessage?: string): ApiError {
    const status = res?.status ?? 0;
    const message =
        fallbackMessage ?? res?.message ?? (status ? `Request failed with status ${status}` : "Request failed");
    return new ApiError(message, status, res?.response);
}

export function assertResponse<T>(res: IResponse<T> | undefined, fallbackMessage?: string): T {
    if (!res || res.status < 200 || res.status >= 300) {
        throw createResponseError(res, fallbackMessage);
    }

    if (res.response === undefined || res.response === null) {
        const message = fallbackMessage ?? res.message ?? "Empty response body";
        throw new ApiError(message, res.status, res.response);
    }

    return res.response;
}

export function assertOk(res: IResponse<unknown> | undefined, fallbackMessage?: string): void {
    if (!res || res.status < 200 || res.status >= 300) {
        throw createResponseError(res, fallbackMessage);
    }
}
