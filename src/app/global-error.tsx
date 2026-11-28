"use client";

import { useTranslation } from "react-i18next";

import "@/i18n";

export default function GlobalError({ reset, retry }: { error: unknown; reset: () => void; retry?: () => void }) {
    const { t, i18n } = useTranslation();
    const recover = retry ?? reset;
    const lang = i18n.language === "enUS" ? "en" : "zh-CN";
    const title = t("fatalErrorTitle");

    return (
        <html lang={lang} style={{ colorScheme: "light dark" }}>
            <body
                style={{
                    margin: 0,
                    minHeight: "100vh",
                    display: "flex",
                    alignItems: "center",
                    backgroundColor: "light-dark(#f8f6f0, #151411)",
                    color: "light-dark(#29251f, #f3eee2)",
                    fontFamily:
                        'Arial, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif'
                }}>
                <title>{`${title} · Corona Studio`}</title>
                <main
                    role="alert"
                    style={{
                        width: "min(720px, calc(100% - 48px))",
                        marginInline: "auto",
                        padding: "48px 32px",
                        border: "1px solid light-dark(#cbc4b5, #454033)",
                        backgroundColor: "light-dark(#ffffff, #1e1c17)"
                    }}>
                    <p
                        style={{
                            margin: 0,
                            fontSize: "11px",
                            fontWeight: 600,
                            letterSpacing: "0.12em",
                            textTransform: "uppercase",
                            color: "light-dark(#5d574d, #b4ac9b)",
                            fontFamily: '"Cascadia Code", "SFMono-Regular", Consolas, Menlo, monospace'
                        }}>
                        SYSTEM / FATAL ERROR
                    </p>
                    <h1
                        style={{
                            margin: "20px 0 0",
                            fontSize: "clamp(1.75rem, 4vw, 2.75rem)",
                            fontWeight: 800,
                            lineHeight: 1.1,
                            letterSpacing: "-0.04em"
                        }}>
                        {title}
                    </h1>
                    <p
                        style={{
                            margin: "20px 0 32px",
                            fontSize: "15px",
                            lineHeight: 1.7,
                            color: "light-dark(#5d574d, #b4ac9b)"
                        }}>
                        {t("fatalErrorDescription")}
                    </p>
                    <button
                        type="button"
                        onClick={recover}
                        style={{
                            padding: "12px 24px",
                            border: "1px solid #ffb21a",
                            borderRadius: 0,
                            backgroundColor: "#ffb21a",
                            color: "#2d210d",
                            fontSize: "14px",
                            fontWeight: 700,
                            letterSpacing: "0.06em",
                            textTransform: "uppercase",
                            cursor: "pointer"
                        }}>
                        {t("reloadPage")}
                    </button>
                </main>
            </body>
        </html>
    );
}
