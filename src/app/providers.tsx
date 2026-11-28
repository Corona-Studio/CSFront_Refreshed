"use client";
import { type ReactNode, startTransition, useEffect } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { Toaster } from "sonner";

import { TooltipProvider } from "@/components/ui/tooltip";
import { I18NLangKey } from "@/helpers/StorageHelper";
import { applyTheme, getTheme, useTheme } from "@/helpers/ThemeDetector";
import i18n, { resources } from "@/i18n";
import localForage from "@/lib/storage";

function SkipToContent() {
    const { t } = useTranslation();
    return (
        <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-primary focus:p-3 focus:text-primary-foreground">
            {t("skipToContent")}
        </a>
    );
}

function Preferences() {
    const theme = useTheme();
    useEffect(() => {
        applyTheme(theme);
    }, [theme]);
    useEffect(() => {
        void localForage.removeItem("AUTH_PASSWORD");
        applyTheme(getTheme());
        const sync = () => {
            document.documentElement.lang = i18n.language === "enUS" ? "en" : "zh-CN";
        };
        sync();
        i18n.on("languageChanged", sync);
        // Defer persisted language changes until after initial SSR hydration finishes
        // committing (including nested Suspense boundaries) to prevent React #418.
        let frameId: number | undefined;
        try {
            const saved = localStorage.getItem(I18NLangKey);
            if (saved && saved in resources && saved !== i18n.language) {
                frameId = window.requestAnimationFrame(() => {
                    startTransition(() => {
                        void i18n.changeLanguage(saved);
                    });
                });
            }
        } catch {
            // Storage access may be restricted in sandboxed contexts; stay on the default locale.
        }
        return () => {
            if (frameId !== undefined) window.cancelAnimationFrame(frameId);
            i18n.off("languageChanged", sync);
        };
    }, []);
    return (
        <Toaster
            richColors
            closeButton
            position="top-right"
            theme={theme}
            toastOptions={{ className: "rounded-none" }}
        />
    );
}
export default function Providers({ children }: { children: ReactNode }) {
    return (
        <I18nextProvider i18n={i18n}>
            <TooltipProvider>
                <SkipToContent />
                <Preferences />
                {children}
            </TooltipProvider>
        </I18nextProvider>
    );
}
