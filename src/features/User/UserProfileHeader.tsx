"use client";
import { LogOut as LogoutIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Badge, Button, Loading } from "@/components/marathon";

import styles from "./UserHome.module.css";

export interface UserProfileHeaderProps {
    userName: string | null | undefined;
    userEmail: string | null | undefined;
    userAvatarUrl: string | null | undefined;
    isPaid: boolean | undefined;
    isPaidLoading: boolean;
    isLoggingOut: boolean;
    onChangeAvatar: () => void;
    onLogout: () => void;
}

export default function UserProfileHeader({
    userName,
    userEmail,
    userAvatarUrl,
    isPaid,
    isPaidLoading,
    isLoggingOut,
    onChangeAvatar,
    onLogout
}: UserProfileHeaderProps) {
    const { t } = useTranslation();
    const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
    const [erroredUrl, setErroredUrl] = useState<string | null>(null);

    const avatarState =
        userAvatarUrl === undefined
            ? "loading"
            : userAvatarUrl === null || erroredUrl === userAvatarUrl
              ? "error"
              : loadedUrl === userAvatarUrl
                ? "loaded"
                : "loading";

    return (
        <div className={styles.profile}>
            <div className={styles.avatarBlock}>
                <div className={styles.avatar} aria-busy={avatarState === "loading"}>
                    {userAvatarUrl && (
                        // oxlint-disable-next-line nextjs/no-img-element -- Versioned user avatars use the configurable external API directly.
                        <img
                            src={userAvatarUrl}
                            alt={t("userAvatar")}
                            style={{ display: avatarState === "loaded" ? "block" : "none" }}
                            onLoad={() => setLoadedUrl(userAvatarUrl)}
                            onError={() => setErroredUrl(userAvatarUrl)}
                        />
                    )}
                    {avatarState === "loading" && <Loading />}
                    {avatarState === "error" && <span>{t("avatarUnavailable")}</span>}
                </div>
                <Button variant="text" theme="primary" onClick={onChangeAvatar}>
                    {t("changeAvatar")}
                </Button>
            </div>
            <div className={styles.identity}>
                <h5>{userName}</h5>
                <span className={styles.email}>{userEmail || t("noEmail")}</span>
                {isPaidLoading && <Loading />}
                {isPaid && <Badge count={t("sponsorBadgeText")} />}
            </div>
            <div className={styles.logout}>
                <Button
                    theme="danger"
                    variant="outline"
                    icon={<LogoutIcon />}
                    loading={isLoggingOut}
                    onClick={onLogout}>
                    {t("logout")}
                </Button>
            </div>
        </div>
    );
}
