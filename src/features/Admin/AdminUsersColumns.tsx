"use client";
import type { TFunction } from "i18next";
import {
    CircleCheck as CheckCircleIcon,
    CircleX as CloseCircleIcon,
    Copy as CopyIcon,
    LockKeyhole as LockOnIcon
} from "lucide-react";

import { Button, type DataTableColumn, Select, Space, Tag } from "@/components/marathon";
import { AdminUserAvatar } from "@/features/Admin/AdminUserAvatar";
import {
    type PendingRoleChange,
    type PendingUserAction,
    USER_ROLE_ENTRIES,
    parseAdminUserType
} from "@/features/Admin/AdminUserDialogs";
import type { AdminUserInfo } from "@/requests/AdminRequests";

import styles from "./AdminUsers.module.css";

interface AdminUsersColumnsOptions {
    t: TFunction;
    avatarVersions: Record<string, number>;
    isBusy: boolean;
    isTransferBusy: boolean;
    onCopyUserId: (userId: string) => void;
    onSelectRole: (change: PendingRoleChange) => void;
    onOpenTransfer: (user: AdminUserInfo) => void;
    onRequestAction: (action: PendingUserAction) => void;
}

function UserAccountCell({
    user,
    avatarVersion,
    t,
    onCopyUserId
}: {
    user: AdminUserInfo;
    avatarVersion: number;
    t: TFunction;
    onCopyUserId: (userId: string) => void;
}) {
    return (
        <div className={styles.userCell}>
            <AdminUserAvatar key={`${user.id}:${avatarVersion}`} user={user} version={avatarVersion} />
            <div className={styles.userDetails}>
                <div className={styles.nameRow}>
                    <strong title={user.userName}>{user.userName || t("unnamedUser")}</strong>
                    <button
                        type="button"
                        className={styles.idButton}
                        title={`${t("copyUserId")}: ${user.id}`}
                        aria-label={`${t("copyUserId")}: ${user.id}`}
                        onClick={() => onCopyUserId(user.id)}>
                        <span>{user.id.slice(0, 8)}</span>
                        <CopyIcon />
                    </button>
                </div>
                <span className={styles.email}>{user.email?.trim() || t("noEmail")}</span>
            </div>
        </div>
    );
}

function UserStatusCell({ user, t }: { user: AdminUserInfo; t: TFunction }) {
    return (
        <div className={styles.statusList}>
            <span className={`${styles.emailStatus} ${user.qqVerified ? styles.verified : styles.unverified}`}>
                {user.qqVerified ? <CheckCircleIcon /> : <CloseCircleIcon />}
                {t(user.qqVerified ? "qqVerified" : "qqUnverified")}
            </span>
            {user.isPaid && <Tag theme="primary">{t("sponsorBadgeText")}</Tag>}
            {user.isLoginBanned && (
                <Tag theme="danger">
                    <LockOnIcon />
                    {t("userLoginBanned")}
                </Tag>
            )}
            {!user.isLoginBanned && user.isLockedOut && (
                <Tag theme="danger">
                    <LockOnIcon />
                    {t("accountLocked")}
                </Tag>
            )}
        </div>
    );
}

function UserRoleCell({
    user,
    roleOptions,
    disabled,
    t,
    onSelectRole
}: {
    user: AdminUserInfo;
    roleOptions: Array<{ label: string; value: number }>;
    disabled: boolean;
    t: TFunction;
    onSelectRole: (change: PendingRoleChange) => void;
}) {
    return (
        <div className={styles.roleControl}>
            <Select
                ariaLabel={`${t("userIdentity")} · ${user.userName}`}
                size="small"
                className={styles.roleSelect}
                value={user.userType}
                disabled={disabled}
                options={roleOptions}
                onChange={(value) => {
                    const nextUserType = parseAdminUserType(value);
                    if (nextUserType !== undefined && nextUserType !== user.userType) {
                        onSelectRole({ user, userType: nextUserType });
                    }
                }}
            />
        </div>
    );
}

function UserOperationsCell({
    user,
    isBusy,
    isTransferBusy,
    t,
    onOpenTransfer,
    onRequestAction
}: {
    user: AdminUserInfo;
    isBusy: boolean;
    isTransferBusy: boolean;
    t: TFunction;
    onOpenTransfer: (user: AdminUserInfo) => void;
    onRequestAction: (action: PendingUserAction) => void;
}) {
    return (
        <Space size="small">
            {user.isPaid && (
                <Button
                    size="small"
                    variant="text"
                    theme="primary"
                    disabled={isBusy || isTransferBusy}
                    onClick={() => onOpenTransfer(user)}>
                    {t("transferRedemptions")}
                </Button>
            )}
            <Button
                size="small"
                variant="text"
                theme="primary"
                disabled={isBusy}
                onClick={() => onRequestAction({ user, type: "resetAvatar" })}>
                {t("resetUserAvatar")}
            </Button>
            <Button
                size="small"
                variant="text"
                theme={user.isLoginBanned ? "primary" : "danger"}
                disabled={isBusy}
                onClick={() => onRequestAction({ user, type: user.isLoginBanned ? "unban" : "ban" })}>
                {t(user.isLoginBanned ? "unbanUserLogin" : "banUserLogin")}
            </Button>
        </Space>
    );
}

export function createAdminUsersColumns({
    t,
    avatarVersions,
    isBusy,
    isTransferBusy,
    onCopyUserId,
    onSelectRole,
    onOpenTransfer,
    onRequestAction
}: AdminUsersColumnsOptions): DataTableColumn<AdminUserInfo>[] {
    const roleOptions = USER_ROLE_ENTRIES.map((entry) => ({
        label: t(entry.labelKey),
        value: entry.value
    }));

    return [
        {
            colKey: "user",
            title: t("userAccount"),
            width: 420,
            cell: ({ row }) => (
                <UserAccountCell
                    user={row}
                    avatarVersion={avatarVersions[row.id] ?? 0}
                    t={t}
                    onCopyUserId={onCopyUserId}
                />
            )
        },
        {
            colKey: "status",
            title: t("accountStatus"),
            width: 240,
            cell: ({ row }) => <UserStatusCell user={row} t={t} />
        },
        {
            colKey: "userType",
            title: t("userIdentity"),
            width: 190,
            cell: ({ row }) => (
                <UserRoleCell
                    user={row}
                    roleOptions={roleOptions}
                    disabled={isBusy}
                    t={t}
                    onSelectRole={onSelectRole}
                />
            )
        },
        {
            colKey: "operations",
            title: t("userOperations"),
            width: 220,
            cell: ({ row }) => (
                <UserOperationsCell
                    user={row}
                    isBusy={isBusy}
                    isTransferBusy={isTransferBusy}
                    t={t}
                    onOpenTransfer={onOpenTransfer}
                    onRequestAction={onRequestAction}
                />
            )
        }
    ];
}
