"use client";
import { useTranslation } from "react-i18next";

import { Alert, Dialog, Input } from "@/components/marathon";
import { AdminUserAvatar } from "@/features/Admin/AdminUserAvatar";
import { type AdminUserInfo, AdminUserType } from "@/requests/AdminRequests";

import styles from "./AdminUsers.module.css";

export const USER_ROLE_KEYS = {
    [AdminUserType.User]: "userRoleUser",
    [AdminUserType.Reader]: "userRoleReader",
    [AdminUserType.Reviewer]: "userRoleReviewer",
    [AdminUserType.ProjectManager]: "userRoleProjectManager",
    [AdminUserType.Admin]: "userRoleAdmin"
} as const;

export const USER_ROLE_ENTRIES = [
    { value: AdminUserType.User, labelKey: USER_ROLE_KEYS[AdminUserType.User] },
    { value: AdminUserType.Reader, labelKey: USER_ROLE_KEYS[AdminUserType.Reader] },
    { value: AdminUserType.Reviewer, labelKey: USER_ROLE_KEYS[AdminUserType.Reviewer] },
    { value: AdminUserType.ProjectManager, labelKey: USER_ROLE_KEYS[AdminUserType.ProjectManager] },
    { value: AdminUserType.Admin, labelKey: USER_ROLE_KEYS[AdminUserType.Admin] }
] as const;

export function parseAdminUserType(value: string | number): AdminUserType | undefined {
    const numeric = Number(value);
    return USER_ROLE_ENTRIES.find((entry) => Number(entry.value) === numeric)?.value;
}

export interface PendingRoleChange {
    user: AdminUserInfo;
    userType: AdminUserType;
}

export interface PendingUserAction {
    user: AdminUserInfo;
    type: "resetAvatar" | "ban" | "unban";
}

export function TransferRedemptionsDialog({
    transferSource,
    targetUserId,
    transferTarget,
    loading,
    onTargetUserIdChange,
    onConfirm,
    onClose
}: {
    transferSource?: AdminUserInfo;
    targetUserId: string;
    transferTarget?: AdminUserInfo;
    loading: boolean;
    onTargetUserIdChange: (value: string) => void;
    onConfirm: () => void;
    onClose: () => void;
}) {
    const { t } = useTranslation();

    return (
        <Dialog
            visible={!!transferSource}
            header={t("transferRedemptions")}
            theme="warning"
            confirmLoading={loading}
            closeOnOverlayClick={!loading}
            onConfirm={onConfirm}
            onClose={() => {
                if (!loading) onClose();
            }}>
            <p>{t("transferRedemptionsDescription", { user: transferSource?.userName })}</p>
            <Input
                aria-label={t("transferTargetUserId")}
                placeholder={t("transferTargetUserId")}
                value={targetUserId}
                disabled={loading}
                onChange={onTargetUserIdChange}
            />
            {transferTarget && (
                <Alert
                    theme="warning"
                    message={t("confirmTransferRedemptions", {
                        source: transferSource?.userName,
                        target: transferTarget.userName,
                        id: transferTarget.id
                    })}
                />
            )}
        </Dialog>
    );
}

export function UserAccountActionDialog({
    pendingAction,
    loading,
    onConfirm,
    onClose
}: {
    pendingAction?: PendingUserAction;
    loading: boolean;
    onConfirm: () => void;
    onClose: () => void;
}) {
    const { t } = useTranslation();
    const headerKey =
        pendingAction?.type === "resetAvatar"
            ? "resetUserAvatar"
            : pendingAction?.type === "ban"
              ? "banUserLogin"
              : "unbanUserLogin";
    const descriptionKey =
        pendingAction?.type === "resetAvatar"
            ? "confirmResetUserAvatar"
            : pendingAction?.type === "ban"
              ? "confirmBanUserLogin"
              : "confirmUnbanUserLogin";

    return (
        <Dialog
            visible={!!pendingAction}
            theme="warning"
            confirmLoading={loading}
            header={t(headerKey)}
            closeOnOverlayClick={!loading}
            onConfirm={onConfirm}
            onClose={() => {
                if (!loading) onClose();
            }}>
            <div className={styles.changeSummary}>
                <strong>{pendingAction?.user.userName}</strong>
                <span>{pendingAction?.user.email?.trim() || t("noEmail")}</span>
            </div>
            <p>{t(descriptionKey, { user: pendingAction?.user.userName })}</p>
        </Dialog>
    );
}

export function UserRoleChangeDialog({
    pendingChange,
    loading,
    onConfirm,
    onClose
}: {
    pendingChange?: PendingRoleChange;
    loading: boolean;
    onConfirm: () => void;
    onClose: () => void;
}) {
    const { t } = useTranslation();

    return (
        <Dialog
            visible={!!pendingChange}
            header={t("confirmUserRoleChange")}
            theme="warning"
            confirmLoading={loading}
            closeOnOverlayClick={!loading}
            onConfirm={onConfirm}
            onClose={() => {
                if (!loading) onClose();
            }}>
            <div className={styles.changeSummary}>
                {pendingChange && <AdminUserAvatar key={pendingChange.user.id} user={pendingChange.user} />}
                <div>
                    <strong>{pendingChange?.user.userName}</strong>
                    <span>{pendingChange?.user.email?.trim() || t("noEmail")}</span>
                </div>
            </div>
            <p>
                {t("confirmUserRoleChangeDescription", {
                    user: pendingChange?.user.userName,
                    role: pendingChange ? t(USER_ROLE_KEYS[pendingChange.userType]) : ""
                })}
            </p>
            <Alert theme="warning" message={t("userRoleTokenNotice")} />
        </Dialog>
    );
}
