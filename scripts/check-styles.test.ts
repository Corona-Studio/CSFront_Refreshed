import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { checkStyles } from "./check-styles";

const roots: string[] = [];
afterEach(() => {
    for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

function fixture(files: Record<string, string>) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "csfront-styles-"));
    roots.push(root);
    for (const [name, content] of Object.entries(files)) {
        const target = path.join(root, "src", name);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, content);
    }
    return root;
}

describe("style audit with the Oxc TypeScript parser", () => {
    it("resolves aliased imports, literal keys, optional access, and Unicode source locations", () => {
        const root = fixture({
            "app/Panel.module.css": ".panel { color: red; }",
            "app/Panel.tsx":
                'import styles from "@/app/Panel.module.css";\nconst label = "中文 🎉";\nexport const Panel = ({ name }: { name: string }) => <div className={styles.panel + styles["panel"] + styles?.panel + styles[name]}>{label}</div>;'
        });
        expect(checkStyles(root)).toEqual({ errors: [], stylesheetCount: 1 });
        fs.appendFileSync(path.join(root, "src/app/Panel.tsx"), '\nstyles["missing"];\nstyles.missing;');
        const { errors } = checkStyles(root);
        expect(errors).toHaveLength(2);
        expect(errors[0]).toContain("Panel.tsx:4: Missing CSS Module class: styles.missing.");
        expect(errors[1]).toContain("Panel.tsx:5: Missing CSS Module class: styles.missing.");
    });

    it("reports missing imports, global CSS outside layout, inline style tags, and orphan styles with accurate lines", () => {
        const root = fixture({
            "app/globals.css": ":root { color: red; }",
            "app/Orphan.module.css": ".unused { color: red; }",
            "app/Panel.tsx": [
                'const heading = "中文 🎉";',
                'import "./globals.css";',
                "",
                'import styles from "./missing.module.css";',
                'export const Panel = () => <>{heading}<style>{"div {}"}</style><style /></>;'
            ].join("\n")
        });
        const { errors } = checkStyles(root);
        expect(errors.some((error) => error.includes("Panel.tsx:2: Only the root layout"))).toBe(true);
        expect(
            errors.some((error) => error.includes("Panel.tsx:4: Stylesheet does not exist: ./missing.module.css."))
        ).toBe(true);
        expect(errors.filter((error) => error.includes("Panel.tsx:5: Move runtime style tags"))).toHaveLength(2);
        expect(errors.some((error) => error.includes("Orphan.module.css:1: Unreferenced stylesheet"))).toBe(true);
    });

    it("keeps cascade, duplicate declaration, !important, and parse-error checks", () => {
        const root = fixture({
            "app/layout.tsx": 'import "./globals.css"; import "./Panel.module.css";',
            "app/globals.css": ":root { color: red; }",
            "app/Panel.module.css":
                "@layer components { .panel { color: red; color: red; display: block !important; } }",
            "app/broken.tsx": "export const = ;"
        });
        const { errors } = checkStyles(root);
        for (const message of [
            "cascade layer order",
            "Duplicate declaration",
            "instead of !important",
            "Source parse error"
        ]) {
            expect(errors.some((error) => error.includes(message))).toBe(true);
        }
    });

    it("handles nested parentheses, quoted strings, and :local inside :global(...)", () => {
        const root = fixture({
            "app/Panel.module.css": [
                ":global(.foo:not(.bar)) .local { color: red; }",
                ".card :global(.a:is(.b, :where(.c))) .inner { color: blue; }",
                ':global([data-label="a)b"].quoted) .afterQuote { color: green; }',
                ":global(.outer :local(.reentered)) { color: purple; }",
                '.attrHost[data-class=".notExported"] { color: black; }'
            ].join("\n"),
            "app/Panel.tsx": [
                'import styles from "./Panel.module.css";',
                "export const valid = [styles.local, styles.card, styles.inner, styles.afterQuote, styles.reentered, styles.attrHost];",
                "export const invalid = [styles.foo, styles.bar, styles.a, styles.b, styles.c, styles.quoted, styles.outer, styles.notExported];"
            ].join("\n")
        });
        const { errors } = checkStyles(root);
        expect(errors).toHaveLength(8);
        for (const name of ["foo", "bar", "a", "b", "c", "quoted", "outer", "notExported"]) {
            expect(
                errors.some((error) => error.includes(`Panel.tsx:3: Missing CSS Module class: styles.${name}.`))
            ).toBe(true);
        }
    });

    it("handles bare :global switches and nested :global blocks", () => {
        const root = fixture({
            "app/Block.module.css": [
                ":global .extA .extB { color: red; }",
                ".localA :global .extC, .localC { color: blue; }",
                ":global.extTight .extNext { color: green; }",
                ":global .extBefore :local .localBack { color: orange; }",
                ":global {",
                "    .blockExt { color: red; }",
                "    @media (min-width: 640px) {",
                "        .mediaExt { color: blue; }",
                "    }",
                "    :local(.localInside) { color: green; }",
                "    :local {",
                "        .localBlock { color: teal; }",
                "    }",
                "}",
                ".outerLocal {",
                "    :global {",
                "        .nestedExt { color: red; }",
                "    }",
                "    .innerLocal { color: blue; }",
                "}"
            ].join("\n"),
            "app/Block.tsx": [
                'import styles from "./Block.module.css";',
                "export const valid = [styles.localA, styles.localC, styles.localBack, styles.localInside, styles.localBlock, styles.outerLocal, styles.innerLocal];",
                "export const invalid = [styles.extA, styles.extB, styles.extC, styles.extTight, styles.extNext, styles.extBefore, styles.blockExt, styles.mediaExt, styles.nestedExt];"
            ].join("\n")
        });
        const { errors } = checkStyles(root);
        expect(errors).toHaveLength(9);
        for (const name of [
            "extA",
            "extB",
            "extC",
            "extTight",
            "extNext",
            "extBefore",
            "blockExt",
            "mediaExt",
            "nestedExt"
        ]) {
            expect(
                errors.some((error) => error.includes(`Block.tsx:3: Missing CSS Module class: styles.${name}.`))
            ).toBe(true);
        }
    });

    it("verifies local CSS @import targets while skipping external packages and URLs", () => {
        const root = fixture({
            "app/layout.tsx": 'import "./globals.css";',
            "app/globals.css": [
                '@import "tailwindcss";',
                '@import "@scope/pkg/tokens.css";',
                '@import "https://example.com/external.css";',
                '@import "../styles/theme.css";',
                '@import "@/styles/base.css";',
                '@import url("../styles/shared.css") layer(components);',
                '@import "./missing.css";',
                '@import url("@/styles/nope.css") screen;'
            ].join("\n"),
            "styles/theme.css": ":root { --tone: red; }",
            "styles/base.css": "body { margin: 0; }",
            "styles/shared.css": ".shared { color: var(--tone); }"
        });
        const { errors, stylesheetCount } = checkStyles(root);
        expect(stylesheetCount).toBe(4);
        expect(errors).toHaveLength(2);
        expect(errors[0]).toContain("globals.css:7: Stylesheet does not exist: ./missing.css.");
        expect(errors[1]).toContain("globals.css:8: Stylesheet does not exist: @/styles/nope.css.");
    });

    it("excludes test and spec files from orphan stylesheet reference counting while still validating class access", () => {
        const root = fixture({
            "app/Used.module.css": ".used { color: red; }",
            "app/Used.tsx":
                'import styles from "./Used.module.css"; export const Used = () => <div className={styles.used} />;',
            "app/Used.test.tsx": 'import styles from "./Used.module.css"; export const x = styles.used;',
            "app/TestOnly.module.css": ".onlyInTest { color: blue; }",
            "app/TestOnly.test.tsx":
                'import styles from "./TestOnly.module.css"; export const y = styles.missingInTest;',
            "app/SpecOnly.module.css": ".onlyInSpec { color: green; }",
            "app/SpecOnly.spec.ts": 'import styles from "./SpecOnly.module.css"; export const z = styles.onlyInSpec;'
        });
        const { errors } = checkStyles(root);
        expect(errors).toHaveLength(3);
        expect(
            errors.some((error) =>
                error.includes("TestOnly.test.tsx:1: Missing CSS Module class: styles.missingInTest.")
            )
        ).toBe(true);
        expect(errors.some((error) => error.includes("TestOnly.module.css:1: Unreferenced stylesheet"))).toBe(true);
        expect(errors.some((error) => error.includes("SpecOnly.module.css:1: Unreferenced stylesheet"))).toBe(true);
        expect(errors.some((error) => error.includes("Used.module.css"))).toBe(false);
    });
});
