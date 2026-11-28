import { describe, expect, it } from "vitest";

import { getBuildDownloadUrl, getBuildName } from "@/helpers/BuildHelper";
import { lxBackendUrl } from "@/requests/ApiConstants";

describe("BuildHelper", () => {
    it.each([
        ["net10.0-windows", "win-x64", "net10.0", "Windows X64"],
        ["net10.0-windows", "win-arm64", "net10.0", "Windows Arm64"],
        ["net10.0-osx", "osx-x64", "net10.0", "macOS Intel"],
        ["net10.0-osx", "osx-arm64", "net10.0", "macOS Apple"],
        ["net10.0-linux", "linux-x64", "net10.0", "Linux X64"],
        ["net10.0-linux", "linux-arm64", "net10.0", "Linux Arm64"]
    ])("maps %s / %s to %s", (framework, runtime, dotNetVersion, expected) => {
        expect(getBuildName(framework, runtime, dotNetVersion)).toBe(expected);
    });

    it("falls back to Unknown Build for unrecognized targets", () => {
        expect(getBuildName("net10.0-freebsd", "freebsd-x64", "net10.0")).toBe("Unknown Build");
    });

    it("builds a canonical download URL using lxBackendUrl by default", () => {
        expect(
            getBuildDownloadUrl({
                id: "build-123",
                framework: "net10.0-osx",
                runtime: "osx-arm64"
            })
        ).toBe(`${lxBackendUrl}/Build/get/build-123/net10.0-osx.osx-arm64.zip`);
    });

    it("encodes path segments and supports custom base URLs", () => {
        expect(
            getBuildDownloadUrl(
                {
                    id: "build/123?x=1",
                    framework: "net10.0 windows",
                    runtime: "win/x64"
                },
                "https://cdn.example.com"
            )
        ).toBe("https://cdn.example.com/Build/get/build%2F123%3Fx%3D1/net10.0%20windows.win%2Fx64.zip");
    });
});
