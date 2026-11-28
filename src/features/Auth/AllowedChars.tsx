"use client";
import { useTranslation } from "react-i18next";

const ALLOWED_SPECIAL_CHARS = ["#", "?", "!", "@", "$", "%", "^", "&", "*", "-", "_"] as const;

export default function AllowedChars() {
    const { t } = useTranslation();

    return (
        <div className="p-1.5">
            <p>{t("onlyAllowedChars")}</p>
            <div className="my-0.5 flex w-full flex-wrap gap-1 select-none">
                {ALLOWED_SPECIAL_CHARS.map((char) => (
                    <code key={char}>{char}</code>
                ))}
            </div>
        </div>
    );
}
