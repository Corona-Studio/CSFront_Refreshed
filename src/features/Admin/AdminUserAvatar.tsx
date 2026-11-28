"use client";
import { useState } from "react";

import type { AdminUserInfo } from "@/requests/AdminRequests";
import { lxBackendUrl } from "@/requests/ApiConstants";

import styles from "./AdminUsers.module.css";

export function getUserInitial(user: Pick<AdminUserInfo, "userName" | "email">): string {
    return (user.userName.trim()[0] ?? user.email?.trim()[0] ?? "?").toLocaleUpperCase();
}

export function AdminUserAvatar({ user, version = 0 }: { user: AdminUserInfo; version?: number }) {
    const [imageFailed, setImageFailed] = useState(false);

    return (
        <span className={styles.avatar} aria-hidden="true">
            {imageFailed ? (
                getUserInitial(user)
            ) : (
                // oxlint-disable-next-line nextjs/no-img-element -- Versioned user avatars use the configurable external API directly.
                <img
                    src={`${lxBackendUrl}/Avatar/${encodeURIComponent(user.id)}?v=${version}`}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={() => setImageFailed(true)}
                />
            )}
        </span>
    );
}
