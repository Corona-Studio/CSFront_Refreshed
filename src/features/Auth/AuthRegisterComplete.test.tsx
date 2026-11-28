/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReadonlyURLSearchParams } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/components/marathon";
import { useUrlQuery } from "@/helpers/UrlQueryHelper";
import { useNavigate } from "@/lib/navigation";

import AuthRegisterComplete from "./AuthRegisterComplete";

const storageMock = vi.hoisted(() => ({
    getItem: vi.fn()
}));

vi.mock("react-i18next", async (importOriginal) => ({
    ...(await importOriginal<typeof import("react-i18next")>()),
    useTranslation: () => ({ t: (key: string) => key })
}));
vi.mock("@/helpers/UrlQueryHelper", () => ({ useUrlQuery: vi.fn() }));
vi.mock("@/lib/navigation", () => ({ useNavigate: vi.fn() }));
vi.mock("@/lib/storage", () => ({ default: storageMock }));

const mockNavigate = vi.fn();

beforeEach(() => {
    vi.mocked(useNavigate).mockReturnValue(mockNavigate);
    vi.mocked(useUrlQuery).mockReturnValue(new ReadonlyURLSearchParams(new URLSearchParams("redirect=/user")));
    vi.spyOn(notify, "success").mockResolvedValue();
    vi.spyOn(notify, "error").mockResolvedValue();
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe("AuthRegisterComplete", () => {
    it("displays active verification code, copies code and group numbers, and links to login", async () => {
        const user = userEvent.setup();
        const copySpy = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
        storageMock.getItem.mockResolvedValue({
            username: "steve",
            verificationCode: "654321",
            verificationCodeExpiresAt: "2099-01-01T00:00:00Z",
            qqGroups: ["12345678", "87654321"]
        });

        render(<AuthRegisterComplete />);

        const codeButton = await screen.findByRole("button", { name: "654321" });
        await user.click(codeButton);
        expect(copySpy).toHaveBeenCalledWith("654321");

        await user.click(screen.getByRole("button", { name: /QQ 12345678/ }));
        expect(copySpy).toHaveBeenCalledWith("12345678");

        expect(screen.getByText("/verify steve 654321")).toBeTruthy();

        await user.click(screen.getByRole("button", { name: "verifiedGoLogin" }));
        expect(mockNavigate).toHaveBeenCalledWith(`/auth/login?redirect=${encodeURIComponent("/user")}`);
    });

    it("shows expired state and request-new-code button when verification code has expired", async () => {
        const user = userEvent.setup();
        storageMock.getItem.mockResolvedValue({
            username: "steve",
            verificationCode: "654321",
            verificationCodeExpiresAt: "2020-01-01T00:00:00Z",
            qqGroups: ["12345678"]
        });

        render(<AuthRegisterComplete />);

        await screen.findByText("verificationCodeExpired");
        expect(screen.getByRole<HTMLButtonElement>("button", { name: "verifiedGoLogin" }).disabled).toBe(true);

        await user.click(screen.getByRole("button", { name: "requestNewVerificationCode" }));
        expect(mockNavigate).toHaveBeenCalledWith(`/auth/login?redirect=${encodeURIComponent("/user")}`);
    });

    it("renders missing verification message when no verification record is stored", async () => {
        storageMock.getItem.mockResolvedValue(null);

        render(<AuthRegisterComplete />);

        await screen.findByText("verificationInfoMissing");
        await waitFor(() =>
            expect(screen.getByRole<HTMLButtonElement>("button", { name: "verifiedGoLogin" }).disabled).toBe(true)
        );
    });
});
