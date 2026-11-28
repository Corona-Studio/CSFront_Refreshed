import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

// Invoke npm through Node rather than a shell; this works across Windows, macOS, and Linux.
function resolveNpmCli() {
    const require = createRequire(import.meta.url);
    try {
        return require.resolve("npm/bin/npm-cli.js");
    } catch {
        const binDir = path.dirname(process.execPath);
        const candidates = [
            process.env.npm_execpath?.endsWith("npm-cli.js") ? process.env.npm_execpath : undefined,
            path.join(binDir, "node_modules/npm/bin/npm-cli.js"),
            path.resolve(binDir, "../lib/node_modules/npm/bin/npm-cli.js"),
            path.resolve(binDir, "../libexec/lib/node_modules/npm/bin/npm-cli.js")
        ].filter(Boolean);
        const found = candidates.find((candidate) => existsSync(candidate));
        if (found) return found;
        throw new Error("Could not locate npm-cli.js next to the current Node.js installation.");
    }
}

// Run against `pnpm build && pnpm start`, never the development server.
const [target = "http://localhost:3000", label = "audit", count = "3", profile = "mobile"] = process.argv.slice(2);
const url = new URL(target);
const runs = Number(count);
if (!/^[a-z0-9_-]+$/i.test(label) || !Number.isInteger(runs) || runs < 1 || runs > 10) {
    throw new Error("Usage: pnpm perf:audit <url> <label> <runs:1-10> <mobile|desktop>");
}
if (!["mobile", "desktop"].includes(profile) || !["http:", "https:"].includes(url.protocol)) {
    throw new Error("Use an HTTP(S) URL and the mobile or desktop profile.");
}
const directory = path.resolve("reports/lighthouse");
await mkdir(directory, { recursive: true });
// Verify the production server is ready. Each run gets a cold browser cache.
const response = await fetch(url);
if (!response.ok) throw new Error(`Target returned HTTP ${response.status}`);
const npmCli = resolveNpmCli();
const results = [];
for (let run = 1; run <= runs; run++) {
    const prefix = path.join(directory, `${label}-${profile}-${run}`);
    const command = spawnSync(
        process.execPath,
        [
            npmCli,
            "exec",
            "--yes",
            "--package=lighthouse@13.6.0",
            "--",
            "lighthouse",
            url.href,
            "--only-categories=performance",
            "--chrome-flags=--headless",
            "--output=json",
            "--output=html",
            `--output-path=${prefix}`,
            "--quiet",
            ...(profile === "desktop" ? ["--preset=desktop"] : [])
        ],
        { stdio: "inherit" }
    );
    if (command.error) throw command.error;
    if (command.status !== 0) throw new Error(`Lighthouse run ${run} failed (${command.status})`);
    const report = JSON.parse(await readFile(`${prefix}.report.json`, "utf8"));
    if (report.runtimeError) throw new Error(report.runtimeError.message);
    const performanceScore = report.categories?.performance?.score;
    if (typeof performanceScore !== "number") {
        throw new Error(`Lighthouse run ${run} did not produce a numeric performance score.`);
    }
    const audits = report.audits ?? {};
    const resourceItems = audits["resource-summary"]?.details?.items ?? [];
    const transferSize = (resourceType) =>
        resourceItems.find((item) => item.resourceType === resourceType)?.transferSize ?? 0;
    results.push({
        score: Math.round(performanceScore * 100),
        fcpMs: audits["first-contentful-paint"]?.numericValue ?? 0,
        lcpMs: audits["largest-contentful-paint"]?.numericValue ?? 0,
        tbtMs: audits["total-blocking-time"]?.numericValue ?? 0,
        cls: audits["cumulative-layout-shift"]?.numericValue ?? 0,
        scriptBytes: transferSize("script"),
        imageBytes: transferSize("image")
    });
    console.log(`Run ${run}/${runs}:`, results.at(-1));
}
const median = (values) => {
    const sorted = values.toSorted((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const summary = {
    url: url.href,
    profile,
    lighthouse: "13.6.0",
    results,
    medians: Object.fromEntries(Object.keys(results[0]).map((key) => [key, median(results.map((run) => run[key]))]))
};
await writeFile(path.join(directory, `${label}-${profile}-summary.json`), JSON.stringify(summary, null, 2) + "\n");
console.log("Medians:", summary.medians);
