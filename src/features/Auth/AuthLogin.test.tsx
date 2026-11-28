/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReadonlyURLSearchParams } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/components/marathon";
import { saveSessionAsync, validateSessionAsync } from "@/helpers/SessionHelper";
import { useUrlQuery } from "@/helpers/UrlQueryHelper";
import { useNavigate } from "@/lib/navigation";
import {
    type RawLoginResponse,
    StoredAuthEmail,
    StoredRegistrationVerification,
    loginAsync,
    startVerificationAsync
} from "@/requests/LxAuthRequests";

import AuthLogin from "./AuthLogin";

const storageMock = vi.hoisted(() => ({
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn()
}));

vi.mock("react-i18next", async (importOriginal) => ({
    ...(await importOriginal<typeof import("react-i18next")>()),
    useTranslation: () => ({ t: (key: string) => key })
}));
vi.mock("@/helpers/SessionHelper", () => ({
    validateSessionAsync: vi.fn(),
    saveSessionAsync: vi.fn()
}));
vi.mock("@/helpers/UrlQueryHelper", () => ({ useUrlQuery: vi.fn() }));
vi.mock("@/lib/navigation", () => ({ useNavigate: vi.fn() }));
vi.mock("@/lib/storage", () => ({ default: storageMock }));
vi.mock("@/requests/LxAuthRequests", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/requests/LxAuthRequests")>()),
    loginAsync: vi.fn(),
    startVerificationAsync: vi.fn()
}));

const mockNavigate = vi.fn();

const loginPayload: RawLoginResponse = {
    username: "steve",
    email: "steve@example.com",
    id: "user-1",
    isPaid: true,
    branch: "main",
    channel: 0,
    token: "jwt-token",
    expiration: "2099-01-01T00:00:00Z"
};

function makeQuery(init?: string | Record<string, string>) {
    return new ReadonlyURLSearchParams(new URLSearchParams(init));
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
    vi.mocked(useUrlQuery).mockReturnValue(makeQuery());
    vi.mocked(validateSessionAsync).mockResolvedValue({
        isAuthenticated: false,
        isAdmin: false,
        isPaid: false,
        token: null
    });
    storageMock.getItem.mockResolvedValue(null);
    storageMock.setItem.mockResolvedValue(null);
    storageMock.removeItem.mockResolvedValue(undefined);
    vi.mocked(saveSessionAsync).mockResolvedValue();
    vi.spyOn(notify, "success").mockResolvedValue();
    vi.spyOn(notify, "error").mockResolvedValue();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe("AuthLogin", () => {
    it("performs a single session validation on mount and redirects when already authenticated", async () => {
        vi.mocked(useUrlQuery).mockReturnValue(makeQuery("redirect=/user/device"));
        vi.mocked(validateSessionAsync).mockResolvedValue({
            isAuthenticated: true,
            isAdmin: false,
            isPaid: true,
            token: "valid-token"
        });

        render(<AuthLogin />);

        await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/user/device"));
        expect(validateSessionAsync).toHaveBeenCalledTimes(1);
    });

    it("encodes the redirect parameter when navigating to register", async () => {
        const user = userEvent.setup();
        vi.mocked(useUrlQuery).mockReturnValue(makeQuery({ redirect: "/user/sponsor?tab=a&step=2" }));

        render(<AuthLogin />);
        await waitFor(() => expect(validateSessionAsync).toHaveBeenCalledTimes(1));

        await user.click(screen.getByRole("button", { name: "register" }));

        expect(mockNavigate).toHaveBeenCalledWith(
            `/auth/register?redirect=${encodeURIComponent("/user/sponsor?tab=a&step=2")}`
        );
    });

    it("submits credentials, saves the session, clears stale verification info, and navigates", async () => {
        const user = userEvent.setup();
        storageMock.getItem.mockImplementation(async (key: string) =>
            key === StoredAuthEmail ? "saved@example.com" : null
        );
        vi.mocked(loginAsync).mockResolvedValue({ status: 200, response: loginPayload });

        render(<AuthLogin />);

        const emailInput = await screen.findByPlaceholderText<HTMLInputElement>("userNameOrEmail");
        await waitFor(() => expect(emailInput.value).toBe("saved@example.com"));

        await user.type(screen.getByPlaceholderText("pleaseInputPassword"), "Secret123!");
        await user.click(screen.getByRole("checkbox", { name: "rememberPassword" }));
        await user.click(screen.getByRole("button", { name: "login" }));

        await waitFor(() =>
            expect(loginAsync).toHaveBeenCalledWith({
                email: "saved@example.com",
                password: "Secret123!"
            })
        );
        expect(saveSessionAsync).toHaveBeenCalledWith(loginPayload, "steve@example.com", true);
        expect(storageMock.removeItem).toHaveBeenCalledWith(StoredRegistrationVerification);
        expect(notify.success).toHaveBeenCalledWith(
            expect.objectContaining({ title: "loginSucceeded", content: "loginSucceededDescription" })
        );
        expect(mockNavigate).toHaveBeenCalledWith("/user");
    });

    it("starts verification and redirects to register complete when login returns 403", async () => {
        const user = userEvent.setup();
        const verification = {
            username: "steve",
            verificationCode: "123456",
            verificationCodeExpiresAt: "2099-01-01T00:00:00Z",
            qqGroups: ["10001"]
        };
        vi.mocked(loginAsync).mockResolvedValue({ status: 403 });
        vi.mocked(startVerificationAsync).mockResolvedValue({ status: 200, response: verification });

        render(<AuthLogin />);

        await user.type(screen.getByPlaceholderText("userNameOrEmail"), "steve");
        await user.type(screen.getByPlaceholderText("pleaseInputPassword"), "Secret123!");
        await user.click(screen.getByRole("button", { name: "login" }));

        await waitFor(() =>
            expect(startVerificationAsync).toHaveBeenCalledWith({
                email: "steve",
                password: "Secret123!"
            })
        );
        expect(storageMock.setItem).toHaveBeenCalledWith(StoredRegistrationVerification, verification);
        expect(mockNavigate).toHaveBeenCalledWith(`/auth/register/complete?redirect=${encodeURIComponent("/user")}`);
    });

    it("notifies the user on invalid credentials", async () => {
        const user = userEvent.setup();
        vi.mocked(loginAsync).mockResolvedValue({ status: 401 });

        render(<AuthLogin />);

        await user.type(screen.getByPlaceholderText("userNameOrEmail"), "steve");
        await user.type(screen.getByPlaceholderText("pleaseInputPassword"), "WrongPass1!");
        await user.click(screen.getByRole("button", { name: "login" }));

        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                expect.objectContaining({ title: "loginFailed", content: "incorrectEmailOrPassword" })
            )
        );
        expect(mockNavigate).not.toHaveBeenCalled();
    });
});
