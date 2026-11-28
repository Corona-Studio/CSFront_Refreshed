"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search as SearchIcon, Users as UsergroupIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { Alert, Button, Card, DataTable, Input, Space, notify } from "@/components/marathon";
import {
    type PendingRoleChange,
    type PendingUserAction,
    TransferRedemptionsDialog,
    UserAccountActionDialog,
    UserRoleChangeDialog
} from "@/features/Admin/AdminUserDialogs";
import { createAdminUsersColumns } from "@/features/Admin/AdminUsersColumns";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import { useClipboardCopy } from "@/hooks/useClipboardCopy";
import { useServerTableState } from "@/hooks/useServerTableState";
import {
    type AdminUserInfo,
    type PagedResult,
    getAdminUsersAsync,
    resetAdminUserAvatarAsync,
    setAdminUserLoginBanAsync,
    transferAdminUserRedemptionsAsync,
    updateAdminUserTypeAsync
} from "@/requests/AdminRequests";
import { ApiError, assertOk, assertResponse } from "@/requests/ApiConstants";
import { queryKeys } from "@/requests/queryKeys";

import tableStyles from "./AdminTable.module.css";
import styles from "./AdminUsers.module.css";

export default function AdminUsers() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const table = useServerTableState({ initialPageSize: 20 });
    const [pendingChange, setPendingChange] = useState<PendingRoleChange>();
    const [pendingAction, setPendingAction] = useState<PendingUserAction>();
    const [transferSource, setTransferSource] = useState<AdminUserInfo>();
    const [targetUserId, setTargetUserId] = useState("");
    const [transferTarget, setTransferTarget] = useState<AdminUserInfo>();
    const [avatarVersions, setAvatarVersions] = useState<Record<string, number>>({});

    const listQueryKey = queryKeys.admin.users.list(table.queryParams);

    const usersQuery = useQuery({
        queryKey: listQueryKey,
        queryFn: async ({ signal }) => {
            const response = await getAdminUsersAsync(
                await getAuthTokenAsync(),
                table.queryParams.search,
                table.queryParams.page,
                table.queryParams.pageSize,
                { signal }
            );
            return assertResponse(response, t("userListLoadFailedDescription"));
        }
    });

    const { copy: copyUserId } = useClipboardCopy({
        onSuccess: (userId) => {
            void notify.success({
                title: t("userIdCopied"),
                content: userId,
                duration: 1600
            });
        },
        onError: () => {
            void notify.error({
                title: t("deviceCopyFailed"),
                duration: 3000
            });
        }
    });

    const updateRoleMutation = useMutation({
        mutationFn: async (change: PendingRoleChange) => {
            const response = await updateAdminUserTypeAsync(await getAuthTokenAsync(), change.user.id, change.userType);
            if (response.status === 409) {
                throw new ApiError(t("userRoleProtectedDescription"), 409, response.response);
            }
            return assertResponse(response, t("userRoleUpdateFailedDescription"));
        },
        onSuccess: (updatedUser, change) => {
            queryClient.setQueryData<PagedResult<AdminUserInfo>>(listQueryKey, (data) =>
                data
                    ? {
                          ...data,
                          items: data.items.map((user) => (user.id === updatedUser.id ? updatedUser : user))
                      }
                    : data
            );
            void notify.success({
                title: t("userRoleUpdateSucceeded"),
                content: t("userRoleUpdateSucceededDescription", { user: change.user.userName }),
                duration: 3000
            });
            setPendingChange(undefined);
        },
        onError: (error) => {
            void notify.error({
                title: t("userRoleUpdateFailed"),
                content: error.message,
                duration: 4000
            });
        }
    });

    const userActionMutation = useMutation({
        mutationFn: async (action: PendingUserAction) => {
            const token = await getAuthTokenAsync();
            const response =
                action.type === "resetAvatar"
                    ? await resetAdminUserAvatarAsync(token, action.user.id)
                    : await setAdminUserLoginBanAsync(token, action.user.id, action.type === "ban");
            if (response.status === 409) {
                throw new ApiError(t("userBanProtected"), 409, response.response);
            }
            assertOk(response, t("userOperationFailed"));
        },
        onSuccess: async (_data, action) => {
            if (action.type === "resetAvatar") {
                setAvatarVersions((versions) => ({ ...versions, [action.user.id]: Date.now() }));
            }
            await queryClient.invalidateQueries({ queryKey: queryKeys.admin.users.all });
            void notify.success({
                title: t("userOperationSucceeded"),
                duration: 3000
            });
            setPendingAction(undefined);
        },
        onError: (error) => {
            void notify.error({
                title: t("userOperationFailed"),
                content: error.message,
                duration: 4000
            });
        }
    });

    const lookupTransferTargetMutation = useMutation({
        mutationFn: async ({ source, rawTargetId }: { source: AdminUserInfo; rawTargetId: string }) => {
            const trimmedId = rawTargetId.trim();
            const response = await getAdminUsersAsync(await getAuthTokenAsync(), trimmedId, 1, 100);
            const page = assertResponse(response, t("transferTargetInvalid"));
            const target = page.items.find((user) => user.id === trimmedId);
            if (!target || target.id === source.id || target.isPaid || target.isLoginBanned) {
                throw new Error(t("transferTargetInvalid"));
            }
            return target;
        },
        onSuccess: (target) => {
            setTransferTarget(target);
        },
        onError: (error) => {
            void notify.error({
                title: t("userOperationFailed"),
                content: error.message,
                duration: 4000
            });
        }
    });

    const executeTransferMutation = useMutation({
        mutationFn: async ({ source, target }: { source: AdminUserInfo; target: AdminUserInfo }) => {
            const response = await transferAdminUserRedemptionsAsync(await getAuthTokenAsync(), source.id, target.id);
            assertOk(response, t("transferRedemptionsFailed"));
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: queryKeys.admin.users.all });
            setTransferSource(undefined);
            setTransferTarget(undefined);
            void notify.success({
                title: t("userOperationSucceeded"),
                duration: 3000
            });
        },
        onError: (error) => {
            void notify.error({
                title: t("userOperationFailed"),
                content: error.message,
                duration: 4000
            });
        }
    });

    const isBusy = updateRoleMutation.isPending || userActionMutation.isPending;
    const isTransferBusy = lookupTransferTargetMutation.isPending || executeTransferMutation.isPending;

    const handleCopyUserId = useCallback(
        (userId: string) => {
            void copyUserId(userId);
        },
        [copyUserId]
    );

    const handleOpenTransfer = useCallback((user: AdminUserInfo) => {
        setTransferSource(user);
        setTargetUserId("");
        setTransferTarget(undefined);
    }, []);

    const handleConfirmTransfer = useCallback(() => {
        if (!transferSource || isTransferBusy) return;
        if (!transferTarget) {
            lookupTransferTargetMutation.mutate({ source: transferSource, rawTargetId: targetUserId });
            return;
        }
        executeTransferMutation.mutate({ source: transferSource, target: transferTarget });
    }, [
        executeTransferMutation,
        isTransferBusy,
        lookupTransferTargetMutation,
        targetUserId,
        transferSource,
        transferTarget
    ]);

    const columns = useMemo(
        () =>
            createAdminUsersColumns({
                t,
                avatarVersions,
                isBusy,
                isTransferBusy,
                onCopyUserId: handleCopyUserId,
                onSelectRole: setPendingChange,
                onOpenTransfer: handleOpenTransfer,
                onRequestAction: setPendingAction
            }),
        [avatarVersions, handleCopyUserId, handleOpenTransfer, isBusy, isTransferBusy, t]
    );

    const totalCount = usersQuery.data?.totalCount ?? 0;

    return (
        <Space direction="vertical" size="large" className={tableStyles.page}>
            <section className={styles.hero}>
                <div className={styles.heroLead}>
                    <span className={styles.heroIcon}>
                        <UsergroupIcon />
                    </span>
                    <div>
                        <h2>{t("accountDirectory")}</h2>
                        <p>{t("userManagementDescription")}</p>
                    </div>
                </div>
                <div className={styles.totalMetric}>
                    <strong>{totalCount.toLocaleString()}</strong>
                    <span>{t(table.search ? "matchingUsers" : "totalUsers")}</span>
                </div>
            </section>

            {usersQuery.error && (
                <Alert
                    theme="error"
                    title={t("userListLoadFailed")}
                    message={usersQuery.error.message}
                    operation={<Button onClick={() => void usersQuery.refetch()}>{t("retry")}</Button>}
                />
            )}

            <Card className={tableStyles.tableCard}>
                <div className={`${tableStyles.toolbar} ${tableStyles.cardToolbar}`}>
                    <div className={tableStyles.listTitle}>
                        <h3>{t(table.search ? "searchResults" : "allUserAccounts")}</h3>
                        <span>{t("managedUserCount", { count: totalCount.toLocaleString() })}</span>
                    </div>
                    <Input
                        className={tableStyles.searchInput}
                        value={table.searchInput}
                        clearable
                        prefixIcon={<SearchIcon />}
                        placeholder={t("searchUsers")}
                        onChange={table.setSearchInput}
                    />
                </div>
                <DataTable<AdminUserInfo>
                    className={`${styles.usersTable} ${tableStyles.table}`}
                    rowKey="id"
                    loading={usersQuery.isLoading || usersQuery.isFetching}
                    data={usersQuery.data?.items ?? []}
                    columns={columns}
                    tableLayout="fixed"
                    empty={t("noUsers")}
                    paginationMode="server"
                    pagination={{
                        current: table.pagination.current,
                        pageSize: table.pagination.pageSize,
                        total: totalCount,
                        pageSizeOptions: [10, 20, 50, 100],
                        showPageSize: true,
                        onChange: table.onPageChange
                    }}
                />
            </Card>

            <TransferRedemptionsDialog
                transferSource={transferSource}
                targetUserId={targetUserId}
                transferTarget={transferTarget}
                loading={isTransferBusy}
                onTargetUserIdChange={(value) => {
                    setTargetUserId(value);
                    setTransferTarget(undefined);
                }}
                onConfirm={handleConfirmTransfer}
                onClose={() => {
                    setTransferSource(undefined);
                    setTransferTarget(undefined);
                }}
            />

            <UserAccountActionDialog
                pendingAction={pendingAction}
                loading={userActionMutation.isPending}
                onConfirm={() => {
                    if (pendingAction && !userActionMutation.isPending) {
                        userActionMutation.mutate(pendingAction);
                    }
                }}
                onClose={() => setPendingAction(undefined)}
            />

            <UserRoleChangeDialog
                pendingChange={pendingChange}
                loading={updateRoleMutation.isPending}
                onConfirm={() => {
                    if (pendingChange && !updateRoleMutation.isPending) {
                        updateRoleMutation.mutate(pendingChange);
                    }
                }}
                onClose={() => setPendingChange(undefined)}
            />
        </Space>
    );
}
