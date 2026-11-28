"use client";
import { KeyRound as KeyIcon, User as UserIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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
import { PasswordPattern } from "@/helpers/ValidationRules";
import { useNavigate } from "@/lib/navigation";
import localForage from "@/lib/storage";
import { StoredPasswordResetEmail, confirmPasswordResetAsync } from "@/requests/LxAuthRequests";

import AllowedChars from "./AllowedChars";

function getStringField(fields: Record<string, unknown>, key: string): string {
    const value = fields[key];
    return typeof value === "string" ? value : "";
}

export default function AuthResetPassword() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const query = useUrlQuery();
    const redirect = getSafeRedirect(query.get("redirect"), "/user");
    const [isLoading, setIsLoading] = useState(false);
    const [savedEmail, setSavedEmail] = useState<string>();
    const form = useRef<FormController>(null);

    useEffect(() => {
        let cancelled = false;

        localForage
            .getItem<string>(StoredPasswordResetEmail)
            .then((email) => {
                if (cancelled) return;
                if (email) setSavedEmail(email);
                form.current?.setFieldsValue({ email: email ?? "" });
            })
            .catch(() => {
                if (!cancelled) setSavedEmail(undefined);
            });

        return () => {
            cancelled = true;
        };
    }, []);

    const passwordsMatch: FieldValidator = async (value) => form.current?.getFieldValue("password") === value;

    async function handleResetPasswordAsync(fields: Record<string, unknown>) {
        const email = getStringField(fields, "email");
        const code = getStringField(fields, "code");
        const newPassword = getStringField(fields, "password");
        if (!email || !code || !newPassword) return;

        setIsLoading(true);
        try {
            const response = await confirmPasswordResetAsync({ email, code, newPassword });
            if (response.status === 401) throw new Error(t("invalidOrExpiredResetCode"));
            if (response.status === 400) throw new Error(t("passwordRuleDescription"));
            if (response.status !== 200) throw new Error(t("passwordResetFailedDescription"));

            await localForage.removeItem(StoredPasswordResetEmail);
            await notify.success({
                title: t("passwordResetSucceeded"),
                content: t("passwordResetSucceededDescription"),
                duration: 4000
            });
            navigate(`/auth/login?redirect=${encodeURIComponent(redirect)}`);
        } catch (error) {
            await notify.error({
                title: t("passwordResetFailed"),
                content: error instanceof Error ? error.message : t("passwordResetFailedDescription"),
                duration: 4000
            });
        } finally {
            setIsLoading(false);
        }
    }

    const onSubmit: FormProps["onSubmit"] = (event) => {
        if (event.validateResult !== true) return;
        void handleResetPasswordAsync(event.fields);
    };

    return (
        <div className="space-y-4 rounded-none bg-card p-5 transition sm:p-8">
            <h1 className="text-2xl leading-normal">{t("resetPassword")}</h1>
            <p className="max-w-[450px] text-sm text-muted-foreground">{t("passwordResetCodeDescription")}</p>
            <Form ref={form} className="w-full min-w-0" onSubmit={onSubmit}>
                <FormItem
                    name="email"
                    initialData={savedEmail}
                    rules={[
                        { required: true, message: t("userNameOrEmail"), type: "error" },
                        { whitespace: true, message: t("userNameOrEmail") }
                    ]}>
                    <Input
                        disabled={isLoading}
                        clearable
                        prefixIcon={<UserIcon />}
                        placeholder={t("userNameOrEmail")}
                    />
                </FormItem>
                <FormItem
                    name="code"
                    rules={[
                        { required: true, message: t("resetCodeRequired"), type: "error" },
                        { pattern: /^\d{6}$/, message: t("resetCodeRuleDescription"), type: "error" }
                    ]}>
                    <Input
                        disabled={isLoading}
                        clearable
                        maxlength={6}
                        prefixIcon={<KeyIcon />}
                        placeholder={t("pleaseInputResetCode")}
                    />
                </FormItem>
                <Tooltip content={<AllowedChars />}>
                    <FormItem
                        name="password"
                        rules={[
                            { required: true, message: t("passwordRequired"), type: "error" },
                            { pattern: PasswordPattern, message: t("passwordRuleDescription"), type: "error" }
                        ]}>
                        <Input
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
                    rules={[
                        { required: true, message: t("passwordRequired"), type: "error" },
                        { validator: passwordsMatch, message: t("passwordIsNotSame") }
                    ]}>
                    <Input
                        disabled={isLoading}
                        type="password"
                        prefixIcon={<KeyIcon />}
                        clearable
                        placeholder={t("confirmPassword")}
                    />
                </FormItem>
                <FormItem>
                    <Button loading={isLoading} theme="primary" type="submit" block>
                        {t("resetPassword")}
                    </Button>
                </FormItem>
            </Form>
        </div>
    );
}
