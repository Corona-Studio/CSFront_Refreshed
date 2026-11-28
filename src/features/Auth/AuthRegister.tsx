"use client";
import { KeyRound as KeyIcon, User as User1Icon } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
    Button,
    type FieldValidator,
    Form,
    type FormController,
    FormItem,
    type FormProps,
    Input,
    Tooltip,
    notify
} from "@/components/marathon";
import { getSafeRedirect } from "@/helpers/RouteHelper";
import { useUrlQuery } from "@/helpers/UrlQueryHelper";
import { PasswordPattern, UsernamePattern } from "@/helpers/ValidationRules";
import { useNavigate } from "@/lib/navigation";
import localForage from "@/lib/storage";
import { StoredAuthEmail, registerAsync } from "@/requests/LxAuthRequests";

import AllowedChars from "./AllowedChars";
import { useTurnstile } from "./useTurnstile";

import layout from "./AuthFormLayout.module.css";

function getStringField(fields: Record<string, unknown>, key: string): string {
    const value = fields[key];
    return typeof value === "string" ? value : "";
}

export default function AuthRegister() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const query = useUrlQuery();

    const redirect = getSafeRedirect(query.get("redirect"), "/user");

    const form = useRef<FormController>(null);
    const [isLoading, setIsLoading] = useState(false);
    const turnstile = useTurnstile({ action: "register" });

    const rePassword: FieldValidator = async (value) => form.current?.getFieldValue("password") === value;

    async function handleRegisterAsync(fields: Record<string, unknown>) {
        const username = getStringField(fields, "username");
        const password = getStringField(fields, "password");
        if (!username || !password || !turnstile.token) return;

        setIsLoading(true);
        try {
            const r = await registerAsync({ password, username, turnstileToken: turnstile.token });
            if (!r.status) throw new Error(t("backendServerError"));
            if (r.status === 400) throw new Error(t("turnstileFailed"));
            if (r.status === 403) throw new Error(t("usernameUsed"));
            if (!r.response) throw new Error(t("unknownLoginErrorDescription"));
            if (!r.response.succeeded) throw new Error(JSON.stringify(r.response.errors));

            await localForage.setItem(StoredAuthEmail, username);
            await notify.success({
                title: t("registerSucceeded"),
                content: t("registerSucceededDescription"),
                duration: 3000
            });

            navigate(`/auth/login?redirect=${encodeURIComponent(redirect)}`);
        } catch (error) {
            await notify.error({
                title: t("registerFailed"),
                content: error instanceof Error ? error.message : t("backendServerError"),
                duration: 3000
            });
        } finally {
            setIsLoading(false);
            turnstile.reset();
        }
    }

    const onSubmit: FormProps["onSubmit"] = (e) => {
        if (e.validateResult !== true) return;
        if (!turnstile.token) return;
        void handleRegisterAsync(e.fields);
    };

    return (
        <div className="w-full max-w-[520px] min-w-0 rounded-none bg-card p-5 transition sm:p-8">
            <h1 className={`${layout.title} text-2xl leading-normal`}>{t("register")}</h1>
            <Form ref={form} onSubmit={onSubmit} className="w-full min-w-0">
                <FormItem
                    name="username"
                    className={layout.field}
                    rules={[
                        { required: true, message: t("usernameRequired"), type: "error" },
                        { pattern: UsernamePattern, message: t("usernameRuleDescription"), type: "error" }
                    ]}>
                    <Input
                        disabled={isLoading}
                        clearable
                        prefixIcon={<User1Icon />}
                        placeholder={t("pleaseInputUserName")}
                    />
                </FormItem>
                <Tooltip content={<AllowedChars />}>
                    <FormItem
                        name="password"
                        className={layout.field}
                        rules={[
                            { required: true, message: t("passwordRequired"), type: "error" },
                            { pattern: PasswordPattern, message: t("passwordRuleDescription"), type: "error" }
                        ]}>
                        <Input
                            name="password"
                            disabled={isLoading}
                            type="password"
                            prefixIcon={<KeyIcon />}
                            clearable
                            placeholder={t("pleaseInputPassword")}
                        />
                    </FormItem>
                </Tooltip>

                <FormItem
                    name="confirmPassword"
                    className={layout.field}
                    rules={[
                        { required: true, message: t("passwordRequired"), type: "error" },
                        { validator: rePassword, message: t("passwordIsNotSame") }
                    ]}>
                    <Input
                        disabled={isLoading}
                        type="password"
                        prefixIcon={<KeyIcon />}
                        clearable
                        placeholder={t("confirmPassword")}
                    />
                </FormItem>
                <div className={layout.turnstile}>
                    <div ref={turnstile.containerRef} className="w-full min-w-0" />
                    {(!turnstile.isConfigured || turnstile.loadFailed) && (
                        <p className="mt-2 text-sm text-destructive">{t("turnstileUnavailable")}</p>
                    )}
                </div>
                <div className={layout.actions}>
                    <Button
                        className="min-w-0 flex-1"
                        loading={isLoading}
                        disabled={!turnstile.token}
                        theme="primary"
                        type="submit"
                        block>
                        {t("register")}
                    </Button>
                    <Button
                        className="shrink-0"
                        theme="default"
                        type="reset"
                        onClick={() => navigate(`/auth/login?redirect=${encodeURIComponent(redirect)}`)}>
                        {t("login")}
                    </Button>
                </div>
            </Form>
        </div>
    );
}
