import { AxiosError } from "axios";
import { afterEach, describe, expect, it } from "vitest";

import {
    acceptContributionAsync,
    createAdminNotificationAsync,
    deleteAdminNotificationAsync,
    deleteContributionItemAsync,
    downloadAdminBuildAsync
} from "@/requests/AdminRequests";
import {
    ApiError,
    assertOk,
    assertResponse,
    buildHeader,
    csBackend,
    deleteAsync,
    getAsync,
    isSuccessfulResponse,
    patchAsync,
    postAsync,
    putAsync
} from "@/requests/ApiConstants";
import { removeDeviceAsync } from "@/requests/LxUserRequests";

const originalAdapter = csBackend.defaults.adapter;
afterEach(() => {
    csBackend.defaults.adapter = originalAdapter;
});

describe("buildHeader", () => {
    it("sets Bearer auth, body data, query params, and optional AbortSignal", () => {
        const controller = new AbortController();
        expect(buildHeader("token-1")).toEqual({
            headers: { Authorization: "Bearer token-1" },
            data: undefined,
            params: undefined
        });

        expect(buildHeader("token-2", { id: 1 }, { page: 2 }, controller.signal)).toEqual({
            headers: { Authorization: "Bearer token-2" },
            data: { id: 1 },
            params: { page: 2 },
            signal: controller.signal
        });
    });
});

function captureError(action: () => void): unknown {
    try {
        action();
        return undefined;
    } catch (error) {
        return error;
    }
}

describe("ApiError, assertResponse, and assertOk", () => {
    it("returns data from assertResponse for 2xx responses including falsy primitives", () => {
        expect(assertResponse({ status: 200, response: false })).toBe(false);
        expect(assertResponse({ status: 200, response: 0 })).toBe(0);
        expect(assertResponse({ status: 200, response: "" })).toBe("");
        expect(assertResponse({ status: 201, response: { ok: true } })).toEqual({ ok: true });
    });

    it("throws ApiError from assertResponse on non-2xx or missing data", () => {
        const notFoundError = captureError(() => assertResponse({ status: 404, message: "Not Found" }, "Custom 404"));
        expect(notFoundError).toBeInstanceOf(ApiError);
        expect(notFoundError).toBeInstanceOf(Error);
        expect(notFoundError).toMatchObject({ name: "ApiError", status: 404, message: "Custom 404" });

        const emptyError = captureError(() => assertResponse({ status: 200, response: undefined }));
        expect(emptyError).toBeInstanceOf(ApiError);
        expect(emptyError).toMatchObject({ status: 200, message: "Empty response body" });

        expect(() => assertResponse(undefined)).toThrow(ApiError);
        expect(() => assertResponse({ status: 503 })).toThrow("Request failed with status 503");
        expect(() => assertResponse({ status: 200, response: null })).toThrow("Empty response body");
    });

    it("passes assertOk on 2xx including 204 and throws ApiError on failures", () => {
        expect(() => assertOk({ status: 200 })).not.toThrow();
        expect(() => assertOk({ status: 204, response: "" })).not.toThrow();

        const conflictError = captureError(() => assertOk({ status: 409, message: "Conflict" }, "Already exists"));
        expect(conflictError).toBeInstanceOf(ApiError);
        expect(conflictError).toMatchObject({ status: 409, message: "Already exists" });

        expect(() => assertOk(undefined)).toThrow("Request failed");
    });
});

describe("HTTP transport error and signal handling", () => {
    it("maps Axios HTTP errors, network errors, and non-Axios exceptions into IResponse", async () => {
        csBackend.defaults.adapter = async (config) => {
            throw new AxiosError("Forbidden", "ERR_BAD_REQUEST", config, undefined, {
                config,
                status: 403,
                statusText: "Forbidden",
                headers: {},
                data: null
            });
        };
        expect(await getAsync("/protected")).toEqual({ status: 403, message: "Forbidden" });

        csBackend.defaults.adapter = async (config) => {
            throw new AxiosError("Network Error", "ERR_NETWORK", config);
        };
        expect(await postAsync("/offline", {})).toEqual({ status: 0, message: "Network Error" });

        csBackend.defaults.adapter = async () => {
            throw new Error("Unexpected failure");
        };
        expect(await putAsync("/broken", {})).toEqual({ status: 0, message: "Unexpected failure" });

        csBackend.defaults.adapter = async () => {
            throw "opaque-error";
        };
        expect(await patchAsync("/opaque", {})).toEqual({ status: 0, message: "Unknown request error" });
    });

    it("forwards AbortSignal through request helpers", async () => {
        const controller = new AbortController();
        csBackend.defaults.adapter = async (config) => {
            expect(config.signal).toBe(controller.signal);
            expect(config.method).toBe("delete");
            return { config, status: 204, statusText: "", headers: {}, data: "" };
        };

        const result = await deleteAsync("/items/1", { signal: controller.signal });
        expect(result.status).toBe(204);
    });
});

describe("admin build downloads", () => {
    it("sends the admin token and receives ZIP data without the API timeout", async () => {
        const archive = new Blob(["archive"], { type: "application/zip" });
        csBackend.defaults.adapter = async (config) => {
            expect(config.url).toBe("/Admin/builds/build-id/download");
            expect(config.headers.Authorization).toBe("Bearer admin-token");
            expect(config.responseType).toBe("blob");
            expect(config.timeout).toBe(0);
            return { config, status: 200, statusText: "OK", headers: {}, data: archive };
        };

        const result = await downloadAdminBuildAsync("admin-token", "build-id");
        expect(result.status).toBe(200);
        expect(result.response).toBe(archive);
    });
});

describe("mutation HTTP responses", () => {
    it("accepts notification creation with 201 and deletion with an empty 204 body", async () => {
        csBackend.defaults.adapter = async (config) => ({
            config,
            status: config.method === "post" ? 201 : 204,
            statusText: "",
            headers: {},
            data: config.method === "post" ? { id: "notification" } : ""
        });
        const created = await createAdminNotificationAsync("token", {
            title: "title",
            content: "content",
            author: "author"
        });
        expect(isSuccessfulResponse(created)).toBe(true);
        expect(created.response).toEqual({ id: "notification" });
        const deleted = await deleteAdminNotificationAsync("token", "notification");
        expect(deleted.status).toBe(204);
        expect(isSuccessfulResponse(deleted)).toBe(true);
        expect(isSuccessfulResponse(await deleteContributionItemAsync("token", "tag", "contribution"))).toBe(true);
        expect(
            isSuccessfulResponse(
                await acceptContributionAsync("token", "resource", { translatedName: "translated", tags: [] })
            )
        ).toBe(true);
    });

    it.each([0, 400, 401, 403, 404, 409, 500])(
        "rejects device deletion failure %s even with a success-shaped body",
        async (status) => {
            csBackend.defaults.adapter = async (config) => ({
                config,
                status,
                statusText: "",
                headers: {},
                data: "succeeded"
            });
            const response = await removeDeviceAsync(
                {
                    id: "device",
                    userId: "user",
                    computerName: "computer",
                    processorId: "cpu",
                    bios: "bios",
                    mac: "mac"
                },
                "token"
            );
            expect(isSuccessfulResponse(response)).toBe(false);
        }
    );
});
