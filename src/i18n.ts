import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { enUS } from "./langs/en_US.ts";
import { zhCN } from "./langs/zh_CN.ts";

export const resources = {
    zhCN: zhCN,
    enUS: enUS
} as const;

const initialLanguage = "zhCN";

void i18n.use(initReactI18next).init({
    lng: initialLanguage,
    fallbackLng: "zhCN",
    // Preserve intentional empty-string overrides (e.g. enUS.corona_studio) after i18next v27 changed the default to false.
    returnEmptyString: true,
    resources,
    interpolation: {
        escapeValue: false // react already safes from xss
    }
});

export default i18n;
