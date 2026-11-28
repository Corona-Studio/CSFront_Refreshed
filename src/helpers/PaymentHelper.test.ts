import { beforeEach, describe, expect, it, vi } from "vitest";

import { checkIsPaidImpl } from "@/helpers/PaymentHelper";

const state = vi.hoisted(() => ({
    getAuthToken: vi.fn(),
    checkUserIsPaid: vi.fn()
}));

vi.mock("i18next", () => ({ t: (key: string) => key }));
vi.mock("@/helpers/StorageHelper", () => ({ getAuthTokenAsync: state.getAuthToken }));
vi.mock("@/requests/LxUserRequests", () => ({ checkUserIsPaidAsync: state.checkUserIsPaid }));

describe("checkIsPaidImpl", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        state.getAuthToken.mockResolvedValue("auth-token");
    });

    it.each([true, false])("returns boolean paid status %s and forwards request options", async (isPaid) => {
        const controller = new AbortController();
        state.checkUserIsPaid.mockResolvedValue({ status: 200, response: isPaid });

        expect(await checkIsPaidImpl({ signal: controller.signal })).toBe(isPaid);
        expect(state.checkUserIsPaid).toHaveBeenCalledWith("auth-token", { signal: controller.signal });
    });

    it("throws failedToGetIsPaidDescription when server returns 404", async () => {
        state.checkUserIsPaid.mockResolvedValue({ status: 404 });
        await expect(checkIsPaidImpl()).rejects.toThrow("failedToGetIsPaidDescription");
    });

    it.each([
        [{ status: 0, message: "Network Error" }],
        [{ status: 500, response: true }],
        [{ status: 200, response: undefined }],
        [undefined]
    ])("throws backendServerError for unsuccessful or empty response %j", async (response) => {
        state.checkUserIsPaid.mockResolvedValue(response);
        await expect(checkIsPaidImpl()).rejects.toThrow("backendServerError");
    });
});
