import fs from "node:fs";
import path from "node:path";

import { parseSync, Visitor } from "oxc-parser";
import postcss from "postcss";
import type { AnyNode, Rule } from "postcss";

const isTestFile = (file: string) => /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(file);

function isExistingFile(filePath: string): boolean {
    try {
        return fs.statSync(filePath).isFile();
    } catch {
        return false;
    }
}

function parseCssImportSpecifier(params: string): string | undefined {
    const trimmed = params.trim();
    const quoted = trimmed.match(/^["']([^"']+)["']/);
    if (quoted) return quoted[1];
    const url = trimmed.match(/^url\(\s*(?:["']([^"']+)["']|([^)\s"']+))\s*\)/i);
    return url?.[1] ?? url?.[2];
}

function isLocalCssImport(specifier: string): boolean {
    return specifier.startsWith("./") || specifier.startsWith("../") || specifier.startsWith("@/");
}

function stripCssComments(text: string): string {
    return text.replace(/\/\*[\s\S]*?\*\//g, "");
}

function isInsideGlobalBlock(rule: Rule): boolean {
    let parent: AnyNode | undefined = rule.parent;
    while (parent) {
        if (parent.type === "rule") {
            const normalized = stripCssComments(parent.selector).trim();
            if (normalized === ":global") return true;
            if (normalized === ":local") return false;
        }
        parent = parent.parent;
    }
    return false;
}

function skipQuotedString(selector: string, start: number): number {
    const quote = selector[start];
    let index = start + 1;
    while (index < selector.length) {
        if (selector[index] === "\\") {
            index += 2;
            continue;
        }
        if (selector[index] === quote) return index + 1;
        index += 1;
    }
    return index;
}

function skipAttributeSelector(selector: string, start: number): number {
    let index = start + 1;
    while (index < selector.length) {
        const ch = selector[index];
        if (ch === "\\") {
            index += 2;
            continue;
        }
        if (ch === '"' || ch === "'") {
            index = skipQuotedString(selector, index);
            continue;
        }
        if (ch === "]") return index + 1;
        index += 1;
    }
    return index;
}

function matchScopePseudo(selector: string, index: number, name: ":global" | ":local"): "functional" | "bare" | null {
    if (!selector.startsWith(name, index)) return null;
    const prev = index > 0 ? selector[index - 1] : undefined;
    if (prev === ":" || prev === "\\") return null;
    const next = selector[index + name.length];
    if (next === "(") return "functional";
    if (!next || !/[\w-]/.test(next)) return "bare";
    return null;
}

/**
 * Extracts only the locally scoped portions of a CSS Modules selector.
 * Handles nested parentheses inside `:global(...)` / `:local(...)`, quoted strings
 * and attribute selectors, bare `:global` / `:local` switches, and ancestor `:global` blocks.
 */
function extractLocalSelector(selector: string, defaultGlobal = false): string {
    let inGlobal = defaultGlobal;
    const parenStack: Array<{ prevGlobal: boolean; resetOnClose: boolean }> = [];
    let output = "";
    let index = 0;

    while (index < selector.length) {
        const ch = selector[index];

        if (ch === "/" && selector[index + 1] === "*") {
            const end = selector.indexOf("*/", index + 2);
            index = end === -1 ? selector.length : end + 2;
            if (!inGlobal) output += " ";
            continue;
        }

        if (ch === "\\") {
            const next = selector[index + 1] ?? "";
            if (!inGlobal) output += ch + next;
            index += next ? 2 : 1;
            continue;
        }

        if (ch === '"' || ch === "'") {
            index = skipQuotedString(selector, index);
            continue;
        }

        if (ch === "[") {
            index = skipAttributeSelector(selector, index);
            continue;
        }

        if (ch === ":") {
            const globalKind = matchScopePseudo(selector, index, ":global");
            if (globalKind === "functional") {
                parenStack.push({ prevGlobal: inGlobal, resetOnClose: true });
                inGlobal = true;
                output += " ";
                index += ":global(".length;
                continue;
            }
            if (globalKind === "bare") {
                inGlobal = true;
                output += " ";
                index += ":global".length;
                continue;
            }

            const localKind = matchScopePseudo(selector, index, ":local");
            if (localKind === "functional") {
                parenStack.push({ prevGlobal: inGlobal, resetOnClose: true });
                inGlobal = false;
                output += " ";
                index += ":local(".length;
                continue;
            }
            if (localKind === "bare") {
                inGlobal = false;
                output += " ";
                index += ":local".length;
                continue;
            }
        }

        if (ch === "(") {
            parenStack.push({ prevGlobal: inGlobal, resetOnClose: false });
            if (!inGlobal) output += ch;
            index += 1;
            continue;
        }

        if (ch === ")") {
            const frame = parenStack.pop();
            if (frame?.resetOnClose) {
                inGlobal = frame.prevGlobal;
                output += " ";
            } else if (!inGlobal) {
                output += ch;
            }
            index += 1;
            continue;
        }

        if (ch === "," && parenStack.length === 0) {
            inGlobal = defaultGlobal;
            output += ",";
            index += 1;
            continue;
        }

        if (!inGlobal) output += ch;
        index += 1;
    }

    return output;
}

export function checkStyles(root = process.cwd()) {
    const sourceRoot = path.join(root, "src");
    const files = fs
        .readdirSync(sourceRoot, { recursive: true, encoding: "utf8" })
        .map((name) => path.join(sourceRoot, name));
    const stylesheets = files.filter((file) => file.endsWith(".css"));
    const sources = files.filter((file) => /\.[jt]sx?$/.test(file));
    const globalFiles = new Set([
        "src/app/globals.css",
        "src/styles/theme.css",
        "src/styles/base.css",
        "src/styles/shared.css"
    ]);
    const referenced = new Set<string>();
    const classes = new Map<string, Set<string>>();
    const errors: string[] = [];
    const relativePath = (file: string) => path.relative(root, file).split(path.sep).join("/");
    const report = (file: string, line: number, message: string) =>
        errors.push(`${path.relative(root, file)}:${line}: ${message}`);
    const resolve = (file: string, specifier: string) =>
        path.resolve(specifier.startsWith("@/") ? sourceRoot : path.dirname(file), specifier.replace(/^@\//, ""));

    for (const file of stylesheets) {
        const relative = relativePath(file);
        if (!file.endsWith(".module.css") && !globalFiles.has(relative))
            report(file, 1, "Component CSS must use .module.css.");
        const tree = postcss.parse(fs.readFileSync(file, "utf8"), { from: file });
        if (
            tree.nodes.some(
                (node) => node.type === "atrule" && node.name === "layer" && node.params === "components"
            ) &&
            !tree.nodes.some(
                (node) =>
                    node.type === "atrule" &&
                    node.name === "layer" &&
                    !node.nodes &&
                    node.params === "theme, base, components, utilities"
            )
        ) {
            report(
                file,
                1,
                "Declare the complete cascade layer order before component rules so route chunks cannot reorder layers."
            );
        }
        const names = new Set<string>();
        tree.walkRules((rule) => {
            // Global hooks and :global blocks do not export module class names.
            const local = extractLocalSelector(rule.selector, isInsideGlobalBlock(rule));
            for (const match of local.matchAll(/\.([A-Za-z_][\w-]*)/g)) names.add(match[1]);
            const declarations = new Set<string>();
            rule.each((node) => {
                if (node.type !== "decl") return;
                const signature = `${node.prop}:${node.value}:${Boolean(node.important)}`;
                if (declarations.has(signature))
                    report(file, node.source?.start?.line ?? 1, `Duplicate declaration: ${node.prop}.`);
                declarations.add(signature);
            });
        });
        tree.walkDecls((decl) => {
            if (decl.important && relative !== "src/styles/base.css")
                report(
                    file,
                    decl.source?.start?.line ?? 1,
                    "Use specificity, a component variant, or a CSS variable instead of !important."
                );
        });
        tree.walkAtRules("import", (rule) => {
            const specifier = parseCssImportSpecifier(rule.params);
            if (!specifier || !isLocalCssImport(specifier)) return;
            const target = resolve(file, specifier);
            if (!isExistingFile(target)) {
                report(file, rule.source?.start?.line ?? 1, `Stylesheet does not exist: ${specifier}.`);
                return;
            }
            referenced.add(target);
        });
        classes.set(file, names);
    }

    for (const file of sources) {
        const text = fs.readFileSync(file, "utf8");
        const source = parseSync(file, text);
        const lineAt = (offset: number) => text.slice(0, offset).split("\n").length;
        for (const error of source.errors) {
            report(file, lineAt(error.labels[0]?.start ?? 0), `Source parse error: ${error.message}`);
        }
        const modules = new Map<string, string>();
        const testFile = isTestFile(file);
        for (const statement of source.program.body) {
            if (statement.type !== "ImportDeclaration") continue;
            const specifier = statement.source.value;
            if (!specifier.endsWith(".css")) continue;
            const line = lineAt(statement.start);
            const target = resolve(file, specifier);
            if (!testFile) referenced.add(target);
            if (!classes.has(target)) report(file, line, `Stylesheet does not exist: ${specifier}.`);
            if (!specifier.endsWith(".module.css") && relativePath(file) !== "src/app/layout.tsx")
                report(file, line, "Only the root layout may import global CSS.");
            const binding = statement.specifiers.find((specifier) => specifier.type === "ImportDefaultSpecifier");
            if (binding) modules.set(binding.local.name, target);
        }
        new Visitor({
            JSXOpeningElement(node) {
                if (node.name.type !== "JSXIdentifier" || node.name.name !== "style") return;
                report(
                    file,
                    lineAt(node.start),
                    "Move runtime style tags to CSS Modules; pass instance values through style or CSS variables."
                );
            },
            MemberExpression(node) {
                if (node.object.type !== "Identifier") return;
                const owner = node.object.name;
                const name =
                    !node.computed && node.property.type === "Identifier"
                        ? node.property.name
                        : node.computed && node.property.type === "Literal" && typeof node.property.value === "string"
                          ? node.property.value
                          : undefined;
                const target = modules.get(owner);
                // Only literal CSS Module keys can be validated by this static audit.
                if (target && name !== undefined && !classes.get(target)?.has(name)) {
                    report(file, lineAt(node.start), `Missing CSS Module class: ${owner}.${name}.`);
                }
            }
        }).visit(source.program);
    }
    for (const file of stylesheets)
        if (!referenced.has(file)) report(file, 1, "Unreferenced stylesheet; remove it or import it from its owner.");
    return { errors, stylesheetCount: stylesheets.length };
}

if (import.meta.main) {
    const { errors, stylesheetCount } = checkStyles();
    if (errors.length) {
        console.error(errors.join("\n"));
        process.exitCode = 1;
    } else {
        console.log(
            `Style checks passed (${stylesheetCount} stylesheets): imports, module references, duplicate declarations, and global boundaries.`
        );
    }
}
