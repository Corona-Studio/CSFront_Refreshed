import { afterEach, describe, expect, it } from "vitest";

import { csBackend } from "@/requests/ApiConstants";
import { type LauncherRawBuildModel, getAllStableBuildsAsync } from "@/requests/LxBuildRequests";

const originalAdapter = csBackend.defaults.adapter;
afterEach(() => {
    csBackend.defaults.adapter = originalAdapter;
});

const sampleBuild: LauncherRawBuildModel = {
    id: "build-1",
    branch: "stable",
    channel: 0,
    releaseDate: "2026-10-01T00:00:00Z",
    releaseNote: "Release notes",
    fileHash: "sha256",
    isPublished: true,
    framework: "net10.0-osx",
    runtime: "osx-arm64"
};

describe("getAllStableBuildsAsync", () => {
    it("returns the builds list on HTTP 200 and forwards AbortSignal", async () => {
        const controller = new AbortController();
        csBackend.defaults.adapter = async (config) => {
            expect(config.method).toBe("get");
            expect(config.url).toBe("/Build/get/latest/all/stable");
            expect(config.signal).toBe(controller.signal);
            return { config, status: 200, statusText: "OK", headers: {}, data: [sampleBuild] };
        };

        expect(await getAllStableBuildsAsync({ signal: controller.signal })).toEqual([sampleBuild]);
    });

    it.each<[number, unknown]>([
        [200, []],
        [200, null],
        [200, { invalid: true }],
        [500, [sampleBuild]],
        [404, []]
    ])("returns undefined for empty, malformed, or failing responses (%s, %j)", async (status, data) => {
        csBackend.defaults.adapter = async (config) => ({
            config,
            status,
            statusText: "",
            headers: {},
            data
        });

        expect(await getAllStableBuildsAsync()).toBeUndefined();
    });
});
