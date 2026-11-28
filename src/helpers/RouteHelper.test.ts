import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getSafeRedirect } from "@/helpers/RouteHelper";

describe("getSafeRedirect", () => {
    beforeEach(() => {
        vi.stubGlobal("window", { location: { origin: "https://corona.studio" } });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("keeps internal paths with query strings and hashes", () => {
        expect(getSafeRedirect("/user/device?tab=active#list", "/user")).toBe("/user/device?tab=active#list");
    });

    it.each([null, "", "https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)"])(
        "rejects unsafe redirect %s",
        (redirect) => {
            expect(getSafeRedirect(redirect, "/user")).toBe("/user");
        }
    );

    it("works safely during server rendering when window is undefined", () => {
        vi.stubGlobal("window", undefined);
        expect(getSafeRedirect("/user/sponsor", "/user")).toBe("/user/sponsor");
        expect(getSafeRedirect("//evil.example", "/user")).toBe("/user");
    });
});
