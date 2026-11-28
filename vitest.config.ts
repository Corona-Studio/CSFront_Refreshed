import { fileURLToPath } from "node:url";

import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    test: {
        restoreMocks: true,
        exclude: [...configDefaults.exclude, ".next/**"],
        projects: [
            {
                extends: true,
                test: {
                    name: "unit",
                    include: ["**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts}"],
                    environment: "node"
                }
            },
            {
                extends: true,
                test: {
                    name: "dom",
                    include: ["**/*.{test,spec}.{jsx,tsx}"],
                    environment: "jsdom"
                }
            }
        ]
    }
});
