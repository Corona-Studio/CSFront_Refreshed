/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReadonlyURLSearchParams } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/components/marathon";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useUrlQuery } from "@/helpers/UrlQueryHelper";
import { useNavigate } from "@/lib/navigation";
import { StoredPasswordResetEmail, confirmPasswordResetAsync } from "@/requests/LxAuthRequests";

import AuthResetPassword from "./AuthResetPassword";

const storageMock = vi.hoisted(() => ({
    getItem: vi.fn(),
    removeItem: vi.fn()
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
    confirmPasswordResetAsync: vi.fn()
}));

const mockNavigate = vi.fn();

function renderResetPassword() {
    return render(
        <TooltipProvider>
            <AuthResetPassword />
        </TooltipProvider>
    );
}

beforeEach(() => {
    vi.stubGlobal(
        "ResizeObserver",
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
    );
    vi.mocked(useNavigate).mockReturnValue(mockNavigate);
    vi.mocked(useUrlQuery).mockReturnValue(new ReadonlyURLSearchParams(new URLSearchParams()));
    storageMock.getItem.mockResolvedValue("steve@example.com");
    storageMock.removeItem.mockResolvedValue(undefined);
    vi.spyOn(notify, "success").mockResolvedValue();
    vi.spyOn(notify, "error").mockResolvedValue();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe("AuthResetPassword", () => {
    it("prefills stored reset email, validates code & confirm password, and resets password on 200", async () => {
        const user = userEvent.setup();
        vi.mocked(confirmPasswordResetAsync).mockResolvedValue({ status: 200 });

        renderResetPassword();

        const emailInput = screen.getByPlaceholderText<HTMLInputElement>("userNameOrEmail");
        await waitFor(() => expect(emailInput.value).toBe("steve@example.com"));

        await user.type(screen.getByPlaceholderText("pleaseInputResetCode"), "123");
        await user.type(screen.getByPlaceholderText("pleaseInputPassword"), "NewPass123!");
        await user.type(screen.getByPlaceholderText("confirmPassword"), "NewPass123!");
        await user.click(screen.getByRole("button", { name: "resetPassword" }));

        await screen.findByText("resetCodeRuleDescription");
        expect(confirmPasswordResetAsync).not.toHaveBeenCalled();

        const codeInput = screen.getByPlaceholderText("pleaseInputResetCode");
        await user.clear(codeInput);
        await user.type(codeInput, "123456");
        await user.click(screen.getByRole("button", { name: "resetPassword" }));

        await waitFor(() =>
            expect(confirmPasswordResetAsync).toHaveBeenCalledWith({
                email: "steve@example.com",
                code: "123456",
                newPassword: "NewPass123!"
            })
        );
        expect(storageMock.removeItem).toHaveBeenCalledWith(StoredPasswordResetEmail);
        expect(notify.success).toHaveBeenCalledWith(expect.objectContaining({ title: "passwordResetSucceeded" }));
        expect(mockNavigate).toHaveBeenCalledWith(`/auth/login?redirect=${encodeURIComponent("/user")}`);
    });

    it("maps 401 response to invalid or expired reset code error", async () => {
        const user = userEvent.setup();
        vi.mocked(confirmPasswordResetAsync).mockResolvedValue({ status: 401 });

        renderResetPassword();

        const emailInput = screen.getByPlaceholderText<HTMLInputElement>("userNameOrEmail");
        await waitFor(() => expect(emailInput.value).toBe("steve@example.com"));

        await user.type(screen.getByPlaceholderText("pleaseInputResetCode"), "654321");
        await user.type(screen.getByPlaceholderText("pleaseInputPassword"), "NewPass123!");
        await user.type(screen.getByPlaceholderText("confirmPassword"), "NewPass123!");
        await user.click(screen.getByRole("button", { name: "resetPassword" }));

        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: "passwordResetFailed",
                    content: "invalidOrExpiredResetCode"
                })
            )
        );
        expect(mockNavigate).not.toHaveBeenCalled();
    });
});
