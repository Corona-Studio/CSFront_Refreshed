"use client";
import { LockKeyhole as LockOnIcon, User as UserIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button, Checkbox, Form, FormItem, type FormProps, Input, notify } from "@/components/marathon";
import { getSafeRedirect } from "@/helpers/RouteHelper";
import { saveSessionAsync, validateSessionAsync } from "@/helpers/SessionHelper";
import { useUrlQuery } from "@/helpers/UrlQueryHelper";
import { useNavigate } from "@/lib/navigation";
import localForage from "@/lib/storage";
import {
    StoredAuthEmail,
    StoredRegistrationVerification,
    loginAsync,
    startVerificationAsync
} from "@/requests/LxAuthRequests";

import layout from "./AuthFormLayout.module.css";

function getStringField(fields: Record<string, unknown>, key: string): string {
    const value = fields[key];
    return typeof value === "string" ? value : "";
}

export default function AuthLogin() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const query = useUrlQuery();

    const redirect = getSafeRedirect(query.get("redirect"), "/user");

    const [isLoading, setIsLoading] = useState(false);
    const [isOpeningPasswordReset, setIsOpeningPasswordReset] = useState(false);
    const [savedEmail, setSavedEmail] = useState<string | null>();

    useEffect(() => {
        let cancelled = false;

        async function setEmailAsync() {
            const email = await localForage.getItem<string>(StoredAuthEmail);
            if (!cancelled) setSavedEmail(email);
        }

        setEmailAsync().catch(() => {
            if (!cancelled) setSavedEmail(null);
        });

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function checkAuthAsync() {
            const session = await validateSessionAsync();
            if (!cancelled && session.isAuthenticated) {
                navigate(redirect);
            }
        }

        checkAuthAsync().catch(() => {
            // Keep the login form available when stored credentials cannot be validated.
        });

        return () => {
            cancelled = true;
        };
    }, [navigate, redirect]);

    async function handleLoginAsync(fields: Record<string, unknown>) {
        const email = getStringField(fields, "email");
        const password = getStringField(fields, "password");
        const rememberMe = Boolean(fields.rememberMe);
        if (!email || !password) return;

        setIsLoading(true);
        try {
            const r = await loginAsync({ email, password });
            if (!r.status) throw new Error(t("unknownLoginErrorDescription"));
            if (r.status === 423) throw new Error(t("loginBannedDescription"));
            if (r.status === 401) throw new Error(t("incorrectEmailOrPassword"));
            if (r.status === 403) {
                const verification = await startVerificationAsync({ email, password });
                if (verification.status !== 200 || !verification.response) {
                    throw new Error(t("accountNotVerified"));
                }
                await localForage.setItem(StoredRegistrationVerification, verification.response);
                navigate(`/auth/register/complete?redirect=${encodeURIComponent(redirect)}`);
                return;
            }
            if (!r.response) throw new Error(t("unknownLoginErrorDescription"));

            if (
                r.response.verificationRequired &&
                r.response.verificationCode &&
                r.response.verificationCodeExpiresAt
            ) {
                await localForage.setItem(StoredRegistrationVerification, {
                    username: r.response.username,
                    verificationCode: r.response.verificationCode,
                    verificationCodeExpiresAt: r.response.verificationCodeExpiresAt,
                    qqGroups: r.response.qqGroups ?? []
                });
                navigate(`/auth/register/complete?redirect=${encodeURIComponent(redirect)}`);
                return;
            }

            await saveSessionAsync(r.response, r.response.email ?? email, rememberMe);
            await localForage.removeItem(StoredRegistrationVerification);

            await notify.success({
                title: t("loginSucceeded"),
                content: t("loginSucceededDescription"),
                duration: 3000
            });

            navigate(redirect);
        } catch (error) {
            await notify.error({
                title: t("loginFailed"),
                content: error instanceof Error ? error.message : t("unknownLoginErrorDescription"),
                duration: 3000
            });
        } finally {
            setIsLoading(false);
        }
    }

    const onSubmit: FormProps["onSubmit"] = (e) => {
        if (e.validateResult !== true) return;
        void handleLoginAsync(e.fields);
    };

    return (
        <div className="rounded-none bg-card p-5 transition sm:p-8">
            <h1 className={`${layout.title} text-2xl leading-normal`}>{t("login")}</h1>
            <Form className="w-full min-w-0" onSubmit={onSubmit}>
                <FormItem
                    name="email"
                    className={layout.field}
                    initialData={savedEmail}
                    rules={[
                        { required: true, message: t("emailRequired"), type: "error" },
                        { whitespace: true, message: t("emailRequired") }
                    ]}>
                    <Input
                        disabled={isLoading}
                        clearable
                        prefixIcon={<UserIcon />}
                        placeholder={t("userNameOrEmail")}
                    />
                </FormItem>
                <FormItem
                    name="password"
                    className={layout.field}
                    rules={[{ required: true, message: t("passwordRequired") }]}>
                    <Input
                        disabled={isLoading}
                        type="password"
                        prefixIcon={<LockOnIcon />}
                        clearable
                        placeholder={t("pleaseInputPassword")}
                    />
                </FormItem>
                <div className={layout.actions}>
                    <Button theme="primary" type="submit" loading={isLoading} className="min-w-0 flex-1" block>
                        {t("login")}
                    </Button>
                    <Button
                        theme="default"
                        type="reset"
                        className="shrink-0"
                        onClick={() =>
                            navigate(
                                redirect ? `/auth/register?redirect=${encodeURIComponent(redirect)}` : "/auth/register"
                            )
                        }>
                        {t("register")}
                    </Button>
                </div>
                <div className={layout.options}>
                    <FormItem name="rememberMe" className={layout.optionField}>
                        <Checkbox disabled={isLoading || isOpeningPasswordReset}>{t("rememberPassword")}</Checkbox>
                    </FormItem>
                    <Button
                        variant="text"
                        theme="primary"
                        type="button"
                        loading={isOpeningPasswordReset}
                        disabled={isLoading}
                        className="shrink-0"
                        onClick={() => {
                            setIsOpeningPasswordReset(true);
                            navigate(`/auth/forgetPassword?redirect=${encodeURIComponent(redirect)}`);
                        }}>
                        {t("forgetPassword")}
                    </Button>
                </div>
            </Form>
        </div>
    );
}
