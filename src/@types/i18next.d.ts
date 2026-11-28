import type { TranslationResource } from "@/langs/zh_CN";

import "i18next";

declare module "i18next" {
    interface CustomTypeOptions {
        defaultNS: "translation";
        resources: TranslationResource;
        returnNull: false;
        returnEmptyString: true;
    }
}
