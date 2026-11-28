/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/components/marathon";
import { checkIsPaidImpl } from "@/helpers/PaymentHelper";
import { clearSessionAsync } from "@/helpers/SessionHelper";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import type IResponse from "@/interfaces/IResponse";
import { useNavigate } from "@/lib/navigation";
import { getCurrentVerificationAsync, redeemAsync } from "@/requests/LxUserRequests";

import UserSponsor from "./UserSponsor";

vi.mock("react-i18next", async (importOriginal) => ({
    ...(await importOriginal<typeof import("react-i18next")>()),
    useTranslation: () => ({ t: (key: string) => key })
}));
vi.mock("@/helpers/PaymentHelper", () => ({ checkIsPaidImpl: vi.fn() }));
vi.mock("@/helpers/SessionHelper", () => ({ clearSessionAsync: vi.fn() }));
vi.mock("@/helpers/StorageHelper", () => ({ getAuthTokenAsync: vi.fn() }));
vi.mock("@/lib/navigation", () => ({ useNavigate: vi.fn() }));
vi.mock("@/requests/LxUserRequests", () => ({
    getCurrentVerificationAsync: vi.fn(),
    redeemAsync: vi.fn()
}));

const mockNavigate = vi.fn();

function renderSponsor() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <QueryClientProvider client={client}>
            <UserSponsor />
        </QueryClientProvider>
    );
    return client;
}

beforeEach(() => {
    vi.mocked(useNavigate).mockReturnValue(mockNavigate);
    vi.mocked(getAuthTokenAsync).mockResolvedValue("valid-token");
    vi.mocked(clearSessionAsync).mockResolvedValue();
    vi.mocked(checkIsPaidImpl).mockResolvedValue(false);
    vi.mocked(getCurrentVerificationAsync).mockResolvedValue({ status: 204 });
    vi.spyOn(notify, "success").mockResolvedValue();
    vi.spyOn(notify, "error").mockResolvedValue();
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe("UserSponsor", () => {
    it("renders external help link with rel=noopener noreferrer", async () => {
        const client = renderSponsor();

        const link = await screen.findByRole("link", { name: "checkHere" });
        expect(link.getAttribute("target")).toBe("_blank");
        expect(link.getAttribute("rel")).toBe("noopener noreferrer");

        client.clear();
    });

    it("awaits redeemAsync before settling loading and refreshing sponsor status", async () => {
        const user = userEvent.setup();
        let resolveRedeem: ((value: IResponse<string>) => void) | undefined;
        vi.mocked(redeemAsync).mockImplementation(
            () =>
                new Promise<IResponse<string>>((resolve) => {
                    resolveRedeem = resolve;
                })
        );
        vi.mocked(checkIsPaidImpl).mockResolvedValueOnce(false).mockResolvedValueOnce(true);

        const client = renderSponsor();
        const input = await screen.findByLabelText("afdOrderNumber");
        await user.type(input, "1234567890123456789012345");

        const submitButton = screen.getByRole("button", { name: "submit" });
        await user.click(submitButton);

        await waitFor(() => expect(redeemAsync).toHaveBeenCalledWith("1234567890123456789012345", "valid-token"));
        expect(submitButton.getAttribute("aria-busy")).toBe("true");
        expect(notify.success).not.toHaveBeenCalled();

        resolveRedeem?.({ status: 200, response: "ok" });

        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                expect.objectContaining({ title: "sponsorThanks", content: "sponsorThanksDescription" })
            )
        );
        await screen.findByRole("heading", { name: "sponsorThanks" });

        client.clear();
    });

    it("settles loading state cleanly without calling redeemAsync when auth token is missing", async () => {
        const user = userEvent.setup();
        vi.mocked(getAuthTokenAsync).mockResolvedValue("");

        const client = renderSponsor();
        const input = await screen.findByLabelText("afdOrderNumber");
        await user.type(input, "1234567890123456789012345");

        const submitButton = screen.getByRole("button", { name: "submit" });
        await user.click(submitButton);

        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                expect.objectContaining({ title: "failedToGetIsPaid", content: "backendServerError" })
            )
        );
        expect(redeemAsync).not.toHaveBeenCalled();
        expect(submitButton.getAttribute("aria-busy")).toBeNull();
        expect(submitButton.hasAttribute("disabled")).toBe(false);

        client.clear();
    });

    it("renders shared QQ verification card for paid users and copies verification command", async () => {
        const user = userEvent.setup();
        const copySpy = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
        vi.mocked(checkIsPaidImpl).mockResolvedValue(true);
        vi.mocked(getCurrentVerificationAsync).mockResolvedValue({
            status: 200,
            response: {
                username: "steve",
                verificationCode: "889900",
                verificationCodeExpiresAt: "2099-01-01T00:00:00Z",
                qqGroups: ["55566677"]
            }
        });

        const client = renderSponsor();

        await screen.findByText("sponsorQqVerificationTitle");
        await user.click(screen.getByRole("button", { name: /QQ 55566677/ }));
        expect(copySpy).toHaveBeenCalledWith("55566677");

        await user.click(screen.getByRole("button", { name: /\/verify steve 889900/ }));
        expect(copySpy).toHaveBeenCalledWith("/verify steve 889900");

        await user.click(screen.getByRole("button", { name: /956810404/ }));
        expect(copySpy).toHaveBeenCalledWith("956810404");

        client.clear();
    });

    it("shows expired warning and disables verify-done button when sponsor verification code expired", async () => {
        vi.mocked(checkIsPaidImpl).mockResolvedValue(true);
        vi.mocked(getCurrentVerificationAsync).mockResolvedValue({
            status: 200,
            response: {
                username: "steve",
                verificationCode: "889900",
                verificationCodeExpiresAt: "2020-01-01T00:00:00Z",
                qqGroups: ["55566677"]
            }
        });

        const client = renderSponsor();

        await screen.findByText("sponsorQqVerificationExpired");
        expect(screen.getByRole("button", { name: "sponsorQqVerificationDone" }).hasAttribute("disabled")).toBe(true);

        client.clear();
    });
});
