"use client";
import { CircleCheck as CheckCircleIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/marathon";
import QqVerificationCard from "@/features/User/QqVerificationCard";
import { getSafeRedirect } from "@/helpers/RouteHelper";
import { useUrlQuery } from "@/helpers/UrlQueryHelper";
import { useNavigate } from "@/lib/navigation";
import localForage from "@/lib/storage";
import { type RegistrationVerificationInfo, StoredRegistrationVerification } from "@/requests/LxAuthRequests";

export default function AuthRegisterComplete() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const query = useUrlQuery();
    const redirect = getSafeRedirect(query.get("redirect"), "/user");
    const [verification, setVerification] = useState<RegistrationVerificationInfo | null>();

    useEffect(() => {
        let cancelled = false;

        localForage
            .getItem<RegistrationVerificationInfo>(StoredRegistrationVerification)
            .then((value) => {
                if (!cancelled) setVerification(value);
            })
            .catch(() => {
                if (!cancelled) setVerification(null);
            });

        return () => {
            cancelled = true;
        };
    }, []);

    if (verification === undefined) return null;

    const goToLogin = () => navigate(`/auth/login?redirect=${encodeURIComponent(redirect)}`);

    return (
        <div className="w-full min-w-0 space-y-6 rounded-none bg-card p-5 sm:p-8">
            <div className="flex items-center gap-3">
                <CheckCircleIcon size="32px" className="text-success" />
                <div>
                    <h1 className="text-2xl leading-normal">{t("registrationComplete")}</h1>
                    <p className="text-sm opacity-70">{t("verificationRequired")}</p>
                </div>
            </div>

            {verification ? (
                <QqVerificationCard
                    verification={verification}
                    variant="registration"
                    onPrimaryAction={goToLogin}
                    onSecondaryAction={goToLogin}
                />
            ) : (
                <>
                    <p>{t("verificationInfoMissing")}</p>
                    <Button theme="primary" block disabled onClick={goToLogin}>
                        {t("verifiedGoLogin")}
                    </Button>
                </>
            )}
        </div>
    );
}
