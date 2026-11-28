"use client";
import { User as UserIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Button, Form, FormItem, type FormProps, Input, notify } from "@/components/marathon";
import { getSafeRedirect } from "@/helpers/RouteHelper";
import { useUrlQuery } from "@/helpers/UrlQueryHelper";
import { useNavigate } from "@/lib/navigation";
import localForage from "@/lib/storage";
import { StoredPasswordResetEmail, requestPasswordResetAsync } from "@/requests/LxAuthRequests";

function getStringField(fields: Record<string, unknown>, key: string): string {
    const value = fields[key];
    return typeof value === "string" ? value : "";
}

export default function AuthForgetPassword() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const query = useUrlQuery();
    const redirect = getSafeRedirect(query.get("redirect"), "/user");
    const [isLoading, setIsLoading] = useState(false);

    async function handleRequestResetAsync(fields: Record<string, unknown>) {
        const identifier = getStringField(fields, "email");
        if (!identifier) return;

        setIsLoading(true);
        try {
            const response = await requestPasswordResetAsync(identifier);
            if (response.status !== 202) throw new Error(t("passwordResetRequestFailedDescription"));

            await localForage.setItem(StoredPasswordResetEmail, identifier);
            await notify.success({
                title: t("passwordResetRequestAccepted"),
                content: t("passwordResetRequestAcceptedDescription"),
                duration: 6000
            });
            navigate(`/auth/resetPassword?redirect=${encodeURIComponent(redirect)}`);
        } catch (error) {
            await notify.error({
                title: t("passwordResetRequestFailed"),
                content: error instanceof Error ? error.message : t("passwordResetRequestFailedDescription"),
                duration: 3000
            });
        } finally {
            setIsLoading(false);
        }
    }

    const onSubmit: FormProps["onSubmit"] = (event) => {
        if (event.validateResult !== true) return;
        void handleRequestResetAsync(event.fields);
    };

    return (
        <div className="space-y-4 rounded-none bg-card p-5 transition sm:p-8">
            <h1 className="text-2xl leading-normal">{t("forgetPassword")}</h1>
            <p className="max-w-[450px] text-sm text-muted-foreground">{t("passwordResetRequestDescription")}</p>
            <Form className="w-full min-w-0" onSubmit={onSubmit}>
                <FormItem
                    name="email"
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
                <FormItem>
                    <Button loading={isLoading} theme="primary" type="submit" block>
                        {t("sendQqResetCode")}
                    </Button>
                    <Button
                        theme="default"
                        type="button"
                        className="ml-3"
                        onClick={() => navigate(`/auth/login?redirect=${encodeURIComponent(redirect)}`)}>
                        {t("login")}
                    </Button>
                </FormItem>
            </Form>
        </div>
    );
}
