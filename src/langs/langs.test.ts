import { afterEach, describe, expect, it } from "vitest";

import i18n from "@/i18n";
import { enUS } from "@/langs/en_US";
import { zhCN } from "@/langs/zh_CN";

const ALLOWLISTED_EMPTY_KEYS: Record<"zhCN" | "enUS", ReadonlySet<string>> = {
    zhCN: new Set(),
    // The home hero <h1> already renders "CORONA STUDIO/" in English, so enUS intentionally omits the Chinese subtitle.
    enUS: new Set(["corona_studio"])
};

function collectLeafEntries(value: unknown, prefix = ""): Map<string, string> {
    const entries = new Map<string, string>();
    if (typeof value === "string") {
        entries.set(prefix, value);
        return entries;
    }
    if (Array.isArray(value)) {
        value.forEach((item, index) => {
            const path = `${prefix}[${index}]`;
            for (const [k, v] of collectLeafEntries(item, path)) entries.set(k, v);
        });
        return entries;
    }
    if (value && typeof value === "object") {
        for (const [key, nested] of Object.entries(value)) {
            const path = prefix ? `${prefix}.${key}` : key;
            for (const [k, v] of collectLeafEntries(nested, path)) entries.set(k, v);
        }
        return entries;
    }
    throw new Error(`Unexpected translation value type at "${prefix}": ${typeof value}`);
}

function collectNodeShapes(value: unknown, prefix = ""): Map<string, string> {
    const shapes = new Map<string, string>();
    if (typeof value === "string") {
        shapes.set(prefix, "string");
        return shapes;
    }
    if (Array.isArray(value)) {
        shapes.set(prefix, `array(${value.length})`);
        value.forEach((item, index) => {
            const path = `${prefix}[${index}]`;
            for (const [k, v] of collectNodeShapes(item, path)) shapes.set(k, v);
        });
        return shapes;
    }
    if (value && typeof value === "object") {
        const keys = Object.keys(value).toSorted();
        shapes.set(prefix || "<root>", `object(${keys.join(",")})`);
        for (const [key, nested] of Object.entries(value)) {
            const path = prefix ? `${prefix}.${key}` : key;
            for (const [k, v] of collectNodeShapes(nested, path)) shapes.set(k, v);
        }
        return shapes;
    }
    throw new Error(`Unexpected translation value type at "${prefix}": ${typeof value}`);
}

function extractPlaceholders(text: string): string[] {
    return [...new Set([...text.matchAll(/\{\{\s*([^},\s]+)\s*(?:,[^}]*)?\}\}/g)].map((m) => m[1]))].toSorted();
}

afterEach(async () => {
    await i18n.changeLanguage("zhCN");
});

describe("i18n locale parity", () => {
    const zhLeaves = collectLeafEntries(zhCN.translation);
    const enLeaves = collectLeafEntries(enUS.translation);

    it("has exact key-tree and array-length parity between zhCN and enUS", () => {
        const zhShapes = collectNodeShapes(zhCN.translation);
        const enShapes = collectNodeShapes(enUS.translation);

        const missingInEn = [...zhLeaves.keys()].filter((key) => !enLeaves.has(key));
        const extraInEn = [...enLeaves.keys()].filter((key) => !zhLeaves.has(key));

        expect(missingInEn).toEqual([]);
        expect(extraInEn).toEqual([]);
        expect(Object.fromEntries(enShapes)).toEqual(Object.fromEntries(zhShapes));
    });

    it("has non-empty values for all keys except explicitly allowlisted intentional empty strings", () => {
        for (const [locale, leaves] of [
            ["zhCN", zhLeaves],
            ["enUS", enLeaves]
        ] as const) {
            const allowlisted = ALLOWLISTED_EMPTY_KEYS[locale];
            const unexpectedEmpty: string[] = [];

            for (const [key, text] of leaves) {
                if (text.trim().length === 0 && !allowlisted.has(key)) {
                    unexpectedEmpty.push(key);
                }
            }
            expect(unexpectedEmpty, `Unexpected empty translations in ${locale}`).toEqual([]);

            for (const key of allowlisted) {
                expect(leaves.has(key), `Allowlisted key "${key}" must exist in ${locale}`).toBe(true);
                expect(leaves.get(key), `Allowlisted key "${key}" in ${locale} should remain empty`).toBe("");
            }
        }
    });

    it("keeps identical interpolation placeholders across zhCN and enUS", () => {
        const mismatches: Array<{ key: string; zh: string[]; en: string[] }> = [];
        for (const [key, zhText] of zhLeaves) {
            const enText = enLeaves.get(key) ?? "";
            const zhVars = extractPlaceholders(zhText);
            const enVars = extractPlaceholders(enText);
            if (zhVars.join(",") !== enVars.join(",")) {
                mismatches.push({ key, zh: zhVars, en: enVars });
            }
        }
        expect(mismatches).toEqual([]);
    });

    it("initializes i18n synchronously and preserves intentional empty-string overrides", async () => {
        expect(i18n.isInitialized).toBe(true);
        expect(i18n.options.initAsync).toBe(false);
        expect(i18n.options.returnEmptyString).toBe(true);
        expect(i18n.t("corona_studio")).toBe("日冕工作室");

        await i18n.changeLanguage("enUS");
        expect(i18n.t("corona_studio")).toBe("");
        expect(i18n.t("adminCenter")).toBe("Admin Center");
        expect(i18n.t("copy")).toBe("Copy");
        expect(i18n.t("paginationLabel")).toBe("Pagination");
        expect(i18n.t("fatalErrorTitle")).toBe("Application error");
    });
});
