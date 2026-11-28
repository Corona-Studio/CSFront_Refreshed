"use client";
import { Copy as CopyIcon, Users as UsergroupIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Alert, Button, notify } from "@/components/marathon";
import { isVerificationCodeExpired } from "@/helpers/VerificationHelper";
import { useClipboardCopy } from "@/hooks/useClipboardCopy";
import { useTick } from "@/hooks/useTick";
import type { RegistrationVerificationInfo } from "@/requests/LxAuthRequests";

export interface QqVerificationCardProps {
    verification: RegistrationVerificationInfo;
    variant: "registration" | "sponsor";
    onPrimaryAction: () => void;
    onSecondaryAction?: () => void;
}

export default function QqVerificationCard({
    verification,
    variant,
    onPrimaryAction,
    onSecondaryAction
}: QqVerificationCardProps) {
    const { t } = useTranslation();
    const now = useTick(variant === "registration" ? 1000 : 30_000);
    const { copy } = useClipboardCopy({
        onSuccess: async (text) => {
            await notify.success({
                title: t("copied"),
                content: text,
                duration: 2000
            });
        },
        onError: async () => {
            await notify.error({
                title: t("deviceCopyFailed"),
                content: t("deviceCopyFailedDescription"),
                duration: 3000
            });
        }
    });

    const command = `/verify ${verification.username} ${verification.verificationCode}`;

    if (variant === "registration") {
        if (now === 0) return null;
        const expired = isVerificationCodeExpired(verification.verificationCodeExpiresAt, now);

        return (
            <>
                {!expired ? (
                    <>
                        <section className="space-y-2 text-center">
                            <p className="text-sm opacity-70">{t("yourVerificationCode")}</p>
                            <button
                                type="button"
                                className="w-full rounded-none border border-blue-400/40 bg-blue-500/10 px-5 py-4 font-mono text-3xl font-bold tracking-[0.35em] text-blue-600 dark:text-blue-300"
                                onClick={() => void copy(verification.verificationCode)}>
                                {verification.verificationCode}
                                <CopyIcon className="ml-3" />
                            </button>
                        </section>

                        <section className="space-y-3">
                            <div className="flex items-center gap-2 font-medium">
                                <UsergroupIcon />
                                <span>{t("joinQqGroup")}</span>
                            </div>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {verification.qqGroups.map((group) => (
                                    <Button key={group} variant="outline" onClick={() => void copy(group)}>
                                        QQ {group} <CopyIcon className="ml-2" />
                                    </Button>
                                ))}
                            </div>
                        </section>

                        <ol className="list-decimal space-y-2 pl-5 text-sm leading-6">
                            <li>{t("verificationStepJoin")}</li>
                            <li>{t("verificationStepPrivateChat")}</li>
                            <li>
                                {t("verificationStepCommand")} <code>{command}</code>
                            </li>
                        </ol>
                    </>
                ) : (
                    <p>{t("verificationCodeExpired")}</p>
                )}

                <Button theme="primary" block disabled={expired} onClick={onPrimaryAction}>
                    {t("verifiedGoLogin")}
                </Button>
                {expired && onSecondaryAction && (
                    <Button block onClick={onSecondaryAction}>
                        {t("requestNewVerificationCode")}
                    </Button>
                )}
            </>
        );
    }

    const expired = now > 0 && isVerificationCodeExpired(verification.verificationCodeExpiresAt, now);

    return (
        <div className="mt-6 border-t border-border pt-6">
            <h3 className="text-lg font-semibold">{t("sponsorQqVerificationTitle")}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("sponsorQqVerificationDescription")}</p>
            <div className="mt-4 flex flex-wrap gap-2">
                {verification.qqGroups.map((group) => (
                    <Button key={group} variant="outline" onClick={() => void copy(group)}>
                        QQ {group} <CopyIcon className="ml-2" />
                    </Button>
                ))}
            </div>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-6">
                <li>{t("verificationStepJoin")}</li>
                <li>{t("verificationStepPrivateChat")}</li>
                <li>{t("verificationStepCommand")}</li>
            </ol>
            <button
                type="button"
                disabled={expired}
                className="mt-3 inline-flex max-w-full items-center rounded-none border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-left font-mono text-sm break-all text-emerald-700 disabled:opacity-50 dark:text-emerald-300"
                onClick={() => void copy(command)}>
                {command}
                <CopyIcon className="ml-3 shrink-0" />
            </button>
            {expired && (
                <div className="mt-4">
                    <Alert theme="warning" message={t("sponsorQqVerificationExpired")} />
                </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
                <Button theme="primary" disabled={expired} onClick={onPrimaryAction}>
                    {t("sponsorQqVerificationDone")}
                </Button>
                {onSecondaryAction && (
                    <Button variant="outline" onClick={onSecondaryAction}>
                        {t("sponsorQqVerificationRefresh")}
                    </Button>
                )}
            </div>
        </div>
    );
}
