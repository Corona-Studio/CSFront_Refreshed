import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { enUS } from "@/langs/en_US";
import { type TranslationResource, zhCN } from "@/langs/zh_CN";

export const resources = {
    zhCN,
    enUS
} as const satisfies Record<string, TranslationResource>;

export type AppLanguage = keyof typeof resources;

const initialLanguage: AppLanguage = "zhCN";

void i18n.use(initReactI18next).init({
    lng: initialLanguage,
    fallbackLng: "zhCN",
    // Keep SSR/hydration initialization synchronous (i18next v27 replacement for initImmediate: false).
    initAsync: false,
    // Preserve intentional empty-string overrides (e.g. enUS.corona_studio) after i18next v27 changed the default to false.
    returnEmptyString: true,
    resources,
    interpolation: {
        escapeValue: false // react already safes from xss
    }
});

export default i18n;
