/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReadonlyURLSearchParams } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/components/marathon";
import { useUrlQuery } from "@/helpers/UrlQueryHelper";
import { useNavigate } from "@/lib/navigation";
import { StoredPasswordResetEmail, requestPasswordResetAsync } from "@/requests/LxAuthRequests";

import AuthForgetPassword from "./AuthForgetPassword";

const storageMock = vi.hoisted(() => ({
    setItem: vi.fn()
}));

vi.mock("react-i18next", async (importOriginal) => ({
    ...(await importOriginal<typeof import("react-i18next")>()),
    useTranslation: () => ({ t: (key: string) => key })
}));
vi.mock("@/helpers/UrlQueryHelper", () => ({ useUrlQuery: vi.fn() }));
vi.mock("@/lib/navigation", () => ({ useNavigate: vi.fn() }));
vi.mock("@/lib/storage", () => ({ default: storageMock }));
vi.mock("@/requests/LxAuthRequests", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/requests/LxAuthRequests")>()),
    requestPasswordResetAsync: vi.fn()
}));

const mockNavigate = vi.fn();

beforeEach(() => {
    vi.mocked(useNavigate).mockReturnValue(mockNavigate);
    vi.mocked(useUrlQuery).mockReturnValue(new ReadonlyURLSearchParams(new URLSearchParams("redirect=/user/sponsor")));
    storageMock.setItem.mockResolvedValue(null);
    vi.spyOn(notify, "success").mockResolvedValue();
    vi.spyOn(notify, "error").mockResolvedValue();
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe("AuthForgetPassword", () => {
    it("blocks empty submit with validation feedback", async () => {
        const user = userEvent.setup();
        render(<AuthForgetPassword />);

        await user.click(screen.getByRole("button", { name: "sendQqResetCode" }));

        await screen.findByRole("alert");
        expect(requestPasswordResetAsync).not.toHaveBeenCalled();
    });

    it("stores reset identifier and navigates to reset password page on 202 response", async () => {
        const user = userEvent.setup();
        vi.mocked(requestPasswordResetAsync).mockResolvedValue({ status: 202 });

        render(<AuthForgetPassword />);

        await user.type(screen.getByPlaceholderText("userNameOrEmail"), "steve@example.com");
        await user.click(screen.getByRole("button", { name: "sendQqResetCode" }));

        await waitFor(() => expect(requestPasswordResetAsync).toHaveBeenCalledWith("steve@example.com"));
        expect(storageMock.setItem).toHaveBeenCalledWith(StoredPasswordResetEmail, "steve@example.com");
        expect(notify.success).toHaveBeenCalledWith(expect.objectContaining({ title: "passwordResetRequestAccepted" }));
        expect(mockNavigate).toHaveBeenCalledWith(
            `/auth/resetPassword?redirect=${encodeURIComponent("/user/sponsor")}`
        );
    });

    it("shows error notification when server rejects reset request", async () => {
        const user = userEvent.setup();
        vi.mocked(requestPasswordResetAsync).mockResolvedValue({ status: 500 });

        render(<AuthForgetPassword />);

        await user.type(screen.getByPlaceholderText("userNameOrEmail"), "steve");
        await user.click(screen.getByRole("button", { name: "sendQqResetCode" }));

        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: "passwordResetRequestFailed",
                    content: "passwordResetRequestFailedDescription"
                })
            )
        );
        expect(mockNavigate).not.toHaveBeenCalled();
    });
});
