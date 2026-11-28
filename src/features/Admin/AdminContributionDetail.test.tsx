/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/components/marathon";
import AdminContributionDetail from "@/features/Admin/AdminContributionDetail";
import {
    getSafeHttpUrl,
    mergeContributionTag,
    parseContributionTags,
    validateContributionAcceptForm
} from "@/features/Admin/contributionLink";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import {
    type PendingContributionDetail,
    acceptContributionAsync,
    banContributionUserAsync,
    deleteContributionItemAsync,
    getPendingContributionDetailAsync
} from "@/requests/AdminRequests";

const navigateMock = vi.fn();
const paramsMock = vi.fn<() => { resourceId?: string }>(() => ({ resourceId: "mod-sodium" }));

vi.mock("react-i18next", async (importOriginal) => ({
    ...(await importOriginal<typeof import("react-i18next")>()),
    useTranslation: () => ({ t: (key: string) => key })
}));

vi.mock("next/navigation", () => ({
    useParams: () => paramsMock()
}));

vi.mock("@/lib/navigation", () => ({
    useNavigate: () => navigateMock
}));

vi.mock("@/helpers/StorageHelper", () => ({
    getAuthTokenAsync: vi.fn()
}));

vi.mock("@/requests/AdminRequests", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/requests/AdminRequests")>()),
    getPendingContributionDetailAsync: vi.fn(),
    deleteContributionItemAsync: vi.fn(),
    banContributionUserAsync: vi.fn(),
    acceptContributionAsync: vi.fn()
}));

const sampleDetail: PendingContributionDetail = {
    resourceId: "mod-sodium",
    originalName: "Sodium",
    translatedName: "钠",
    rating: 4.8,
    translations: [
        {
            id: "tr-1",
            userId: "user-alice",
            userName: "Alice",
            thirdPartyTranslateRecordId: "mod-sodium",
            translatedName: "钠渲染优化"
        }
    ],
    links: [
        {
            id: "lnk-xss",
            userId: "user-evil",
            userName: "Attacker",
            thirdPartyTranslateRecordId: "mod-sodium",
            link: "javascript:alert(1)"
        },
        {
            id: "lnk-data",
            userId: "user-evil-2",
            userName: "DataAttacker",
            thirdPartyTranslateRecordId: "mod-sodium",
            link: "data:text/html,<script>alert(1)</script>"
        },
        {
            id: "lnk-safe",
            userId: "user-alice",
            userName: "Alice",
            thirdPartyTranslateRecordId: "mod-sodium",
            link: "https://modrinth.com/mod/sodium"
        }
    ],
    tags: [
        {
            id: "tag-1",
            userId: "user-alice",
            userName: "Alice",
            thirdPartyTranslateRecordId: "mod-sodium",
            value: "optimization"
        }
    ],
    ratings: [
        {
            id: "rate-1",
            userId: "user-bob",
            userName: "Bob",
            thirdPartyInfoId: "mod-sodium",
            rate: 5
        }
    ]
};

function renderWithQueryClient(ui: ReactNode) {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false }
        }
    });
    return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
    paramsMock.mockReturnValue({ resourceId: "mod-sodium" });
    vi.mocked(getAuthTokenAsync).mockResolvedValue("admin-token");
    vi.mocked(getPendingContributionDetailAsync).mockResolvedValue({ status: 200, response: sampleDetail });
    vi.mocked(deleteContributionItemAsync).mockResolvedValue({ status: 200, response: {} });
    vi.mocked(banContributionUserAsync).mockResolvedValue({ status: 200, response: {} });
    vi.mocked(acceptContributionAsync).mockResolvedValue({ status: 200, response: {} });
    vi.spyOn(notify, "success").mockResolvedValue(undefined);
    vi.spyOn(notify, "error").mockResolvedValue(undefined);
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe("contributionLink helpers", () => {
    it("allows only http and https URLs and blocks javascript:, data:, and malformed URLs", () => {
        expect(getSafeHttpUrl("https://modrinth.com/mod/sodium")).toBe("https://modrinth.com/mod/sodium");
        expect(getSafeHttpUrl("  http://example.com/path?a=1#top  ")).toBe("http://example.com/path?a=1#top");

        expect(getSafeHttpUrl("javascript:alert(1)")).toBeNull();
        expect(getSafeHttpUrl("JAVASCRIPT:alert(1)")).toBeNull();
        expect(getSafeHttpUrl("java\tscript:alert(1)")).toBeNull();
        expect(getSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
        expect(getSafeHttpUrl("vbscript:msgbox(1)")).toBeNull();
        expect(getSafeHttpUrl("file:///etc/passwd")).toBeNull();
        expect(getSafeHttpUrl("//evil.example/phish")).toBeNull();
        expect(getSafeHttpUrl("/relative/path")).toBeNull();
        expect(getSafeHttpUrl("not-a-url")).toBeNull();
        expect(getSafeHttpUrl("   ")).toBeNull();
        expect(getSafeHttpUrl(undefined)).toBeNull();
    });

    it("parses, merges, and validates accept form fields cleanly", () => {
        expect(parseContributionTags(" optimization, performance, optimization , ")).toEqual([
            "optimization",
            "performance"
        ]);
        expect(mergeContributionTag("optimization", "fabric")).toBe("optimization, fabric");
        expect(mergeContributionTag("optimization", "optimization")).toBe("optimization");

        expect(
            validateContributionAcceptForm(
                { translatedName: "", link: "javascript:alert(1)", tags: " , " },
                (key) => key
            )
        ).toEqual({
            translatedName: "translatedNameRequired",
            link: "resourceLinkInvalid",
            tags: "resourceTagsRequired"
        });
    });
});

describe("AdminContributionDetail", () => {
    it("never renders javascript: or data: contribution links as href anchors while keeping https links clickable", async () => {
        const { container } = renderWithQueryClient(<AdminContributionDetail />);

        await screen.findByText("Sodium");

        // Unsafe URLs are visible as plain text for moderation, never as clickable anchors.
        expect(screen.getByText("javascript:alert(1)")).toBeTruthy();
        expect(screen.getByText("data:text/html,<script>alert(1)</script>")).toBeTruthy();

        const anchors = Array.from(container.querySelectorAll("a"));
        expect(anchors).toHaveLength(1);
        expect(anchors[0]?.getAttribute("href")).toBe("https://modrinth.com/mod/sodium");
        expect(anchors[0]?.getAttribute("target")).toBe("_blank");
        expect(anchors[0]?.getAttribute("rel")).toBe("noopener noreferrer");
        expect(container.querySelector('a[href*="javascript"]')).toBeNull();
        expect(container.querySelector('a[href*="data:"]')).toBeNull();

        // Prefilled final resource link skips the malicious first entry and picks the first safe http(s) URL.
        const linkInput = screen.getByLabelText<HTMLInputElement>("finalResourceLink");
        expect(linkInput.value).toBe("https://modrinth.com/mod/sodium");
    });

    it("validates and submits the official resource acceptance flow", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<AdminContributionDetail />);

        await screen.findByText("Sodium");

        // Reject unsafe link in accept form before opening confirmation dialog.
        const linkInput = screen.getByLabelText("finalResourceLink");
        await user.clear(linkInput);
        await user.type(linkInput, "javascript:alert(1)");
        await user.click(screen.getByRole("button", { name: "acceptAsOfficialResource" }));
        expect(screen.getByText("resourceLinkInvalid")).toBeTruthy();
        expect(screen.queryByRole("dialog")).toBeNull();

        // Restore a valid link, adopt translation, and accept.
        await user.clear(linkInput);
        await user.type(linkInput, "https://modrinth.com/mod/sodium");
        await user.click(screen.getAllByRole("button", { name: "adoptContribution" })[0]);
        await user.click(screen.getByRole("button", { name: "acceptAsOfficialResource" }));

        const dialog = await screen.findByRole("dialog");
        await user.click(within(dialog).getByRole("button", { name: /^(confirm|确认)$/ }));

        await waitFor(() => {
            expect(acceptContributionAsync).toHaveBeenCalledWith("admin-token", "mod-sodium", {
                translatedName: "钠渲染优化",
                link: "https://modrinth.com/mod/sodium",
                tags: ["optimization"]
            });
        });
        expect(notify.success).toHaveBeenCalledWith(expect.objectContaining({ title: "acceptContributionSucceeded" }));
        expect(navigateMock).toHaveBeenCalledWith("/admin/contributions");
    });

    it("supports deleting a contribution item and banning an abusive contributor", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<AdminContributionDetail />);

        await screen.findByText("Sodium");

        // Delete the first translation contribution.
        await user.click(screen.getAllByRole("button", { name: "delete" })[0]);
        const deleteDialog = await screen.findByRole("dialog");
        await user.click(within(deleteDialog).getByRole("button", { name: /^(confirm|确认)$/ }));

        await waitFor(() => {
            expect(deleteContributionItemAsync).toHaveBeenCalledWith("admin-token", "translation", "tr-1");
        });
        expect(notify.success).toHaveBeenCalledWith(expect.objectContaining({ title: "deleteContributionSucceeded" }));

        // Ban contributor with 400 already-banned response surfaces specific error message.
        vi.mocked(banContributionUserAsync).mockResolvedValueOnce({ status: 400, response: undefined });
        await user.click(screen.getAllByRole("button", { name: "banUser" })[0]);
        const banDialog = await screen.findByRole("dialog");
        await user.click(within(banDialog).getByRole("button", { name: /^(confirm|确认)$/ }));

        await waitFor(() => {
            expect(banContributionUserAsync).toHaveBeenCalledWith("admin-token", "user-alice");
        });
        expect(notify.error).toHaveBeenCalledWith(
            expect.objectContaining({ title: "banUserFailed", content: "userAlreadyBanned" })
        );
    });

    it("shows not-found error state when the contribution does not exist", async () => {
        vi.mocked(getPendingContributionDetailAsync).mockResolvedValueOnce({ status: 404, response: undefined });
        renderWithQueryClient(<AdminContributionDetail />);

        expect(await screen.findByText("contributionNotFound")).toBeTruthy();
    });
});
