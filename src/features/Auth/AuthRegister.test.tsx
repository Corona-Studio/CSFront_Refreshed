/** @vitest-environment jsdom */
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReadonlyURLSearchParams } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/components/marathon";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useUrlQuery } from "@/helpers/UrlQueryHelper";
import { useNavigate } from "@/lib/navigation";
import { StoredAuthEmail, registerAsync } from "@/requests/LxAuthRequests";

import AuthRegister from "./AuthRegister";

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
    registerAsync: vi.fn()
}));

const mockNavigate = vi.fn();

function renderRegister() {
    return render(
        <TooltipProvider>
            <AuthRegister />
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
    storageMock.setItem.mockResolvedValue(null);
    vi.spyOn(notify, "success").mockResolvedValue();
    vi.spyOn(notify, "error").mockResolvedValue();
});

afterEach(() => {
    cleanup();
    delete window.turnstile;
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe("AuthRegister", () => {
    it("shows unavailable warning and disables submit when Turnstile is not configured", () => {
        vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
        renderRegister();

        expect(screen.getByText("turnstileUnavailable")).toBeTruthy();
        const submit = screen.getByRole<HTMLButtonElement>("button", { name: "register" });
        expect(submit.disabled).toBe(true);
    });

    it("renders Turnstile widget, validates password confirmation, submits, and resets widget", async () => {
        const user = userEvent.setup();
        vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "test-site-key");
        let capturedCallback: ((token: string) => void) | undefined;
        const reset = vi.fn();
        const remove = vi.fn();
        window.turnstile = {
            render: vi.fn((_container, options) => {
                capturedCallback = options.callback;
                return "widget-1";
            }),
            reset,
            remove
        };
        vi.mocked(registerAsync).mockResolvedValue({ status: 200, response: { succeeded: true } });

        const { unmount } = renderRegister();

        expect(window.turnstile.render).toHaveBeenCalledWith(
            expect.any(HTMLElement),
            expect.objectContaining({ sitekey: "test-site-key", action: "register" })
        );

        act(() => {
            capturedCallback?.("turnstile-token-123");
        });

        await user.type(screen.getByPlaceholderText("pleaseInputUserName"), "valid_user1");
        await user.type(screen.getByPlaceholderText("pleaseInputPassword"), "StrongPass1!");
        await user.type(screen.getByPlaceholderText("confirmPassword"), "MismatchPass1!");
        await user.click(screen.getByRole("button", { name: "register" }));

        await screen.findByText("passwordIsNotSame");
        expect(registerAsync).not.toHaveBeenCalled();

        const confirmInput = screen.getByPlaceholderText("confirmPassword");
        await user.clear(confirmInput);
        await user.type(confirmInput, "StrongPass1!");
        await user.click(screen.getByRole("button", { name: "register" }));

        await waitFor(() =>
            expect(registerAsync).toHaveBeenCalledWith({
                username: "valid_user1",
                password: "StrongPass1!",
                turnstileToken: "turnstile-token-123"
            })
        );
        expect(storageMock.setItem).toHaveBeenCalledWith(StoredAuthEmail, "valid_user1");
        expect(reset).toHaveBeenCalledWith("widget-1");
        expect(mockNavigate).toHaveBeenCalledWith(`/auth/login?redirect=${encodeURIComponent("/user")}`);

        unmount();
        expect(remove).toHaveBeenCalledWith("widget-1");
    });

    it("reports username conflict when registerAsync returns 403", async () => {
        const user = userEvent.setup();
        vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "test-site-key");
        let capturedCallback: ((token: string) => void) | undefined;
        window.turnstile = {
            render: vi.fn((_container, options) => {
                capturedCallback = options.callback;
                return "widget-2";
            }),
            reset: vi.fn(),
            remove: vi.fn()
        };
        vi.mocked(registerAsync).mockResolvedValue({ status: 403 });

        renderRegister();
        act(() => {
            capturedCallback?.("token-ok");
        });

        await user.type(screen.getByPlaceholderText("pleaseInputUserName"), "taken_user");
        await user.type(screen.getByPlaceholderText("pleaseInputPassword"), "StrongPass1!");
        await user.type(screen.getByPlaceholderText("confirmPassword"), "StrongPass1!");
        await user.click(screen.getByRole("button", { name: "register" }));

        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                expect.objectContaining({ title: "registerFailed", content: "usernameUsed" })
            )
        );
    });
});
