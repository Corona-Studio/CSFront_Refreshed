"use client";

import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import "@/i18n";

export default function ErrorPage({ reset, retry }: { error: unknown; reset: () => void; retry?: () => void }) {
    const { t } = useTranslation();
    const recover = retry ?? reset;
    return (
        <div className="m-container py-24" role="alert">
            <p className="m-kicker">SYSTEM / ERROR</p>
            <h1 className="mt-6">{t("errorPageTitle")}</h1>
            <p className="my-8 text-muted-foreground">{t("errorPageDescription")}</p>
            <Button onClick={recover}>{t("reloadPage")}</Button>
        </div>
    );
}
