import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import { JSDOM } from "jsdom";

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

const args = process.argv.slice(2);
const checksOnly = args.includes("--checks-only");
const positional = args.filter((arg) => arg !== "--checks-only");
assert(positional.length <= 1, "Usage: pnpm seo:audit [url] [--checks-only]");
const unknownFlag = positional.find((arg) => arg.startsWith("-"));
assert(!unknownFlag, `Unknown flag: ${unknownFlag}. Optional mode: --checks-only`);

const [target = "http://localhost:3217"] = positional;
const base = new URL(target);
assert(["http:", "https:"].includes(base.protocol), "Use an HTTP(S) production server URL");
const directory = path.resolve("reports/lighthouse");
await mkdir(directory, { recursive: true });
const paths = ["/", "/lx", "/lx/download", "/cmfs"];
const canonicalBase = "https://corona.studio";
const checks = [];

async function fetchOk(route, options) {
    const response = await fetch(new URL(route, base), options);
    assert.equal(response.status, 200, `${route} HTTP status`);
    return response;
}

const sitemap = await (await fetchOk("/sitemap.xml")).text();
const robots = await (await fetchOk("/robots.txt")).text();
assert(robots.includes(`Sitemap: ${canonicalBase}/sitemap.xml`), "robots.txt sitemap directive");
for (const privatePath of ["/auth", "/user", "/admin", "/design-system", "/lx/download/thanks"]) {
    if (privatePath === "/auth") assert(!robots.includes("Disallow: /auth"), "robots.txt allows /auth");
    else assert(robots.includes(`Disallow: ${privatePath}`), `robots.txt disallows ${privatePath}`);
    const document = new JSDOM(await (await fetchOk(privatePath === "/auth" ? "/auth/login" : privatePath)).text())
        .window.document;
    assert(document.querySelector('meta[name="robots"]')?.content?.includes("noindex"), `${privatePath} noindex`);
}

const index = await (await fetchOk("/index.json")).json();
assert(Array.isArray(index?.pages), "/index.json pages array");
assert.equal(index.pages.length, paths.length, "/index.json page count");
const llms = await (await fetchOk("/llms.txt")).text();
const full = await (await fetchOk("/llms-full.txt")).text();

for (const route of paths) {
    const response = await fetchOk(route);
    assert(response.headers.get("content-type")?.includes("text/html"), `${route} HTML content-type`);
    assert(response.headers.get("vary")?.toLowerCase().includes("accept"), `${route} Vary: Accept`);
    const document = new JSDOM(await response.text()).window.document;
    assert(document.title.length > 0, `${route} title`);
    assert((document.querySelector('meta[name="description"]')?.content?.length ?? 0) > 30, `${route} description`);
    assert.equal(
        document.querySelector('link[rel="canonical"]')?.href,
        `${canonicalBase}${route}`,
        `${route} canonical`
    );
    assert.equal(document.querySelectorAll("h1").length, 1, `${route} H1`);
    const image = document.querySelector('meta[property="og:image"]')?.content;
    assert(image, `${route} og:image`);
    const social = await fetchOk(new URL(image).pathname);
    assert(social.headers.get("content-type")?.includes("image/png"), `${route} og:image content-type`);
    const socialBuffer = await social.arrayBuffer();
    assert(socialBuffer.byteLength >= 24, `${route} og:image PNG header`);
    assert.equal(new DataView(socialBuffer).getUint32(16), 1200, `${route} og:image width`);
    assert(document.querySelector('meta[name="twitter:card"]'), `${route} twitter:card`);
    const structured = [...document.querySelectorAll('script[type="application/ld+json"]')]
        .map((script) => script.textContent?.trim())
        .filter(Boolean)
        .map((text) => JSON.parse(text));
    assert(
        structured.some(
            (data) =>
                data &&
                typeof data === "object" &&
                Array.isArray(data["@graph"]) &&
                data["@graph"].some((item) => ["WebPage", "CollectionPage"].includes(item?.["@type"]))
        ),
        `${route} JSON-LD WebPage/CollectionPage`
    );
    assert(sitemap.includes(`<loc>${canonicalBase}${route}</loc>`), `${route} sitemap entry`);
    const page = index.pages.find((entry) => entry.url === `${canonicalBase}${route}`);
    assert(page, `${route} /index.json entry`);
    const markdownPath = new URL(page.markdown).pathname;
    const staticResponse = await fetchOk(markdownPath);
    assert(staticResponse.headers.get("content-type")?.includes("text/markdown"), `${markdownPath} content-type`);
    const staticContent = await staticResponse.text();
    const negotiated = await fetchOk(route, { headers: { Accept: "text/markdown" } });
    assert(negotiated.headers.get("content-type")?.includes("text/markdown"), `${route} negotiated content-type`);
    assert(negotiated.headers.get("cache-control")?.includes("no-store"), `${route} negotiated cache-control`);
    assert.equal(await negotiated.text(), staticContent, `${route} negotiated markdown body`);
    assert.equal(page.content, staticContent, `${route} /index.json content parity`);
    assert(llms.includes(page.markdown), `${route} llms.txt reference`);
    assert(full.includes(staticContent), `${route} llms-full.txt content`);
    const htmlPreferred = await fetchOk(route, { headers: { Accept: "text/html,text/markdown;q=0.5" } });
    assert(htmlPreferred.headers.get("content-type")?.includes("text/html"), `${route} html-preferred content-type`);
    const head = await fetchOk(route, { method: "HEAD", headers: { Accept: "text/markdown" } });
    assert.equal(await head.text(), "", `${route} HEAD empty body`);
    checks.push({
        path: route,
        metadata: "passed",
        structuredData: "passed",
        staticIndex: "passed",
        markdownNegotiation: "passed"
    });
}

assert.equal((await fetch(new URL("/markdown/unknown.md", base))).status, 404, "unknown markdown 404");
console.log("SEO integration checks passed for all public pages.");
await writeFile(
    path.join(directory, "seo-checks.json"),
    JSON.stringify(
        { measuredAt: new Date().toISOString(), target: base.href, authenticationCrawling: "allowed", checks },
        null,
        2
    ) + "\n"
);

if (!checksOnly) {
    const npmCli = resolveNpmCli();
    const scores = [];
    for (const [routeIndex, route] of paths.entries()) {
        const prefix = path.join(directory, `seo-${routeIndex}`);
        const command = spawnSync(
            process.execPath,
            [
                npmCli,
                "exec",
                "--yes",
                "--package=lighthouse@13.6.0",
                "--",
                "lighthouse",
                new URL(route, base).href,
                "--only-categories=seo",
                "--chrome-flags=--headless",
                "--output=json",
                "--output=html",
                `--output-path=${prefix}`,
                "--quiet"
            ],
            { stdio: "inherit" }
        );
        if (command.error) throw command.error;
        assert.equal(command.status, 0, `Lighthouse ${route}`);
        const report = JSON.parse(await readFile(`${prefix}.report.json`, "utf8"));
        assert(!report.runtimeError, report.runtimeError?.message);
        const seoCategory = report.categories?.seo;
        assert(typeof seoCategory?.score === "number", `Lighthouse ${route} SEO score`);
        const failures = (seoCategory.auditRefs ?? [])
            .map(({ id }) => report.audits?.[id])
            .filter((audit) => audit && audit.score !== null && audit.score < 1)
            .map(({ id, title, description, details }) => ({ id, title, description, details }));
        const result = { path: route, score: Math.round(seoCategory.score * 100), failures };
        scores.push(result);
        console.log(result);
    }
    await writeFile(
        path.join(directory, "seo-summary.json"),
        JSON.stringify(
            { measuredAt: new Date().toISOString(), target: base.href, lighthouse: "13.6.0", checks, scores },
            null,
            2
        ) + "\n"
    );
}
