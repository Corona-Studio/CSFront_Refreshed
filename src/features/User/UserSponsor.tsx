"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck as CheckCircleIcon, Copy as CopyIcon, Users as UsergroupIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
    Alert,
    Button,
    Col,
    Divider,
    Form,
    FormItem,
    type FormProps,
    Input,
    Loading,
    Row,
    notify
} from "@/components/marathon";
import PromoCard from "@/components/marathon/promo-card";
import { checkIsPaidImpl } from "@/helpers/PaymentHelper";
import { clearSessionAsync } from "@/helpers/SessionHelper";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import { AfdOrderNumberPattern } from "@/helpers/ValidationRules";
import { useClipboardCopy } from "@/hooks/useClipboardCopy";
import { useNavigate } from "@/lib/navigation";
import { assertResponse } from "@/requests/ApiConstants";
import { getCurrentVerificationAsync, redeemAsync } from "@/requests/LxUserRequests";
import { queryKeys } from "@/requests/queryKeys";

import QqVerificationCard from "./QqVerificationCard";

const INSIDER_QQ_GROUP = "956810404";

export default function UserSponsor() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [recentlyRedeemed, setRecentlyRedeemed] = useState(false);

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

    const posters = [
        {
            imgLink: "/assets/lx/LauncherX_Poster.webp",
            link: "https://afdian.com/a/launcherx",
            title: t("afdCardTitle"),
            description: t("afdCardDescription")
        },
        {
            imgLink: "/assets/lx/LauncherX_Poster_Main.webp",
            link: "https://www.minebbs.com/resources/launcherx.7182/",
            title: t("minebbsCardTitle"),
            description: t("minebbsCardDescription")
        }
    ];

    const isPaid = useQuery({
        queryKey: queryKeys.user.isPaid(),
        queryFn: ({ signal }) => checkIsPaidImpl({ signal })
    });

    const verification = useQuery({
        queryKey: queryKeys.user.sponsorVerification(),
        enabled: isPaid.data === true,
        retry: false,
        queryFn: async ({ signal }) => {
            const authToken = await getAuthTokenAsync();
            if (!authToken) throw new Error(t("backendServerError"));
            const response = await getCurrentVerificationAsync(authToken, { signal });
            if (response.status === 204) return null;
            return assertResponse(response, t("backendServerError"));
        }
    });

    const redeemMutation = useMutation({
        mutationFn: async (orderNumber: string) => {
            const authToken = await getAuthTokenAsync();
            if (!authToken) throw new Error(t("backendServerError"));

            const response = await redeemAsync(orderNumber, authToken);
            if (!response.status) throw new Error(t("backendServerError"));
            if (response.status === 204) throw new Error(t("userAlreadySponsor"));
            if (response.status === 400) throw new Error(t("backendServerError"));
            if (response.status === 403) throw new Error(t("redeemAlreadyUsedOrInvalid"));
            if (response.status === 404) throw new Error(t("userNotFound"));
            return assertResponse(response, t("backendServerError"));
        },
        onSuccess: async () => {
            await notify.success({
                title: t("sponsorThanks"),
                content: t("sponsorThanksDescription"),
                duration: 3000
            });
            setRecentlyRedeemed(true);
            await queryClient.invalidateQueries({ queryKey: queryKeys.user.isPaid() });
            await queryClient.invalidateQueries({ queryKey: queryKeys.user.sponsorVerification() });
        },
        onError: async (error) => {
            await notify.error({
                title: t("failedToGetIsPaid"),
                content: error.message,
                duration: 3000
            });
        }
    });

    const onSubmit: FormProps["onSubmit"] = (e) => {
        if (e.validateResult !== true) return;
        const orderNumber = typeof e.fields.orderNumber === "string" ? e.fields.orderNumber : "";
        if (!orderNumber) return;
        redeemMutation.mutate(orderNumber);
    };

    const verificationInfo = verification.data;

    return (
        <div>
            {isPaid.error && (
                <Alert
                    theme="error"
                    message={isPaid.error.message}
                    operation={
                        <Button variant="outline" onClick={() => void isPaid.refetch()}>
                            {t("retry")}
                        </Button>
                    }
                />
            )}
            {!isPaid.data && (
                <Alert
                    theme="info"
                    message={t("howToCheckSponsorOrderNumber")}
                    operation={
                        <a href={t("checkHereLink")} target="_blank" rel="noopener noreferrer">
                            {t("checkHere")}
                        </a>
                    }
                    close
                />
            )}

            {isPaid.data && (
                <section className="rounded-none border border-border bg-card p-5 sm:p-8">
                    <div className="flex items-start gap-4">
                        <CheckCircleIcon size="32px" className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <div className="space-y-2">
                            <h2 className="text-xl font-semibold">{t("sponsorThanks")}</h2>
                            <p className="text-sm leading-6 text-muted-foreground">{t("sponsorThanksDescription")}</p>
                        </div>
                    </div>

                    <div className="mt-6 border-t border-border pt-6">
                        <div className="flex flex-wrap items-center gap-3">
                            <UsergroupIcon className="text-emerald-600 dark:text-emerald-400" />
                            <span className="font-medium">{t("sponsorInsiderGroupTitle")}</span>
                            <Button variant="outline" size="small" onClick={() => void copy(INSIDER_QQ_GROUP)}>
                                {INSIDER_QQ_GROUP} <CopyIcon className="ml-2" />
                            </Button>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">
                            {t("sponsorInsiderGroupDescription")}
                        </p>
                    </div>

                    {verificationInfo && !verification.isError && (
                        <QqVerificationCard
                            verification={verificationInfo}
                            variant="sponsor"
                            onPrimaryAction={() => void verification.refetch()}
                            onSecondaryAction={() => void verification.refetch()}
                        />
                    )}

                    {recentlyRedeemed && verification.isError && (
                        <div className="mt-6 border-t border-border pt-6">
                            <h3 className="text-lg font-semibold">{t("sponsorQqVerificationTitle")}</h3>
                            <p className="mt-2 text-sm leading-6 text-muted-foreground">
                                {t("sponsorQqVerificationLoginHint")}
                            </p>
                            <Button
                                className="mt-4"
                                theme="primary"
                                onClick={() => {
                                    void clearSessionAsync().then(() => navigate("/auth/login?redirect=/user/sponsor"));
                                }}>
                                {t("sponsorQqVerificationLogin")}
                            </Button>
                        </div>
                    )}
                </section>
            )}

            {isPaid.isLoading && (
                <div className="p-[5%]">
                    <Loading />
                </div>
            )}

            {!isPaid.isLoading && !isPaid.data && (
                <div className="pt-12">
                    <Form className="max-w-[50vh]" onSubmit={onSubmit}>
                        <FormItem
                            label={t("afdOrderNumber")}
                            name="orderNumber"
                            rules={[
                                { required: true, message: t("afdOrderNumberRequired"), type: "error" },
                                { min: 23, message: t("afdOrderNumberRuleDescription"), type: "error" },
                                { max: 30, message: t("afdOrderNumberRuleDescription"), type: "error" },
                                {
                                    pattern: AfdOrderNumberPattern,
                                    message: t("afdOrderNumberRuleDescription"),
                                    type: "warning"
                                }
                            ]}>
                            <Input disabled={redeemMutation.isPending} />
                        </FormItem>
                        <FormItem>
                            <Button loading={redeemMutation.isPending} theme="primary" type="submit" block>
                                {t("submit")}
                            </Button>
                        </FormItem>
                    </Form>
                </div>
            )}

            <Divider />

            <div>
                <Row>
                    {posters.map((post) => (
                        <Col md={6} lg={6} key={post.link}>
                            <PromoCard
                                image={post.imgLink}
                                title={post.title}
                                description={post.description}
                                href={post.link}
                                actionLabel={t("goto")}
                            />
                        </Col>
                    ))}
                </Row>
            </div>
        </div>
    );
}
