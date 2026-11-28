"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { Plus as AddIcon, Trash2 as DeleteIcon, Pencil as EditIcon, Search as SearchIcon } from "lucide-react";
import { useCallback, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import {
    Alert,
    Button,
    Card,
    DataTable,
    type DataTableColumn,
    Dialog,
    Input,
    Space,
    Tag,
    Textarea,
    notify
} from "@/components/marathon";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import { useServerTableState } from "@/hooks/useServerTableState";
import {
    type AdminNotificationInfo,
    type NotificationWriteRequest,
    createAdminNotificationAsync,
    deleteAdminNotificationAsync,
    getAdminNotificationsAsync,
    updateAdminNotificationAsync
} from "@/requests/AdminRequests";
import { assertOk, assertResponse } from "@/requests/ApiConstants";
import { queryKeys } from "@/requests/queryKeys";

import styles from "./AdminManagement.module.css";
import tableStyles from "./AdminTable.module.css";

interface NotificationDraft {
    title: string;
    author: string;
    content: string;
}

const emptyDraft: NotificationDraft = { title: "", author: "", content: "" };

function NotificationContentCell({ notification }: { notification: AdminNotificationInfo }) {
    return (
        <div className={styles.notificationCell}>
            <strong>{notification.title}</strong>
            <span className={styles.contentPreview}>{notification.content}</span>
        </div>
    );
}

function NotificationAuthorCell({ author }: { author: string }) {
    return <Tag>{author}</Tag>;
}

function NotificationActionsCell({
    notification,
    t,
    onEdit,
    onDelete
}: {
    notification: AdminNotificationInfo;
    t: TFunction;
    onEdit: (notification: AdminNotificationInfo) => void;
    onDelete: (notification: AdminNotificationInfo) => void;
}) {
    return (
        <div className={styles.actions}>
            <Button variant="outline" icon={<EditIcon />} onClick={() => onEdit(notification)}>
                {t("edit")}
            </Button>
            <Button theme="danger" variant="outline" icon={<DeleteIcon />} onClick={() => onDelete(notification)}>
                {t("delete")}
            </Button>
        </div>
    );
}

function createAdminNotificationsColumns({
    t,
    onEdit,
    onDelete
}: {
    t: TFunction;
    onEdit: (notification: AdminNotificationInfo) => void;
    onDelete: (notification: AdminNotificationInfo) => void;
}): DataTableColumn<AdminNotificationInfo>[] {
    return [
        {
            colKey: "notification",
            title: t("notification"),
            width: 420,
            cell: ({ row }) => <NotificationContentCell notification={row} />
        },
        {
            colKey: "author",
            title: t("notificationAuthor"),
            width: 180,
            cell: ({ row }) => <NotificationAuthorCell author={row.author} />
        },
        {
            colKey: "publishDate",
            title: t("publishDate"),
            width: 190,
            cell: ({ row }) => new Date(row.publishDate).toLocaleString()
        },
        {
            colKey: "actions",
            title: t("actions"),
            width: 180,
            cell: ({ row }) => <NotificationActionsCell notification={row} t={t} onEdit={onEdit} onDelete={onDelete} />
        }
    ];
}

export default function AdminNotifications() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const fieldIdPrefix = useId();
    const table = useServerTableState({ initialPageSize: 20 });
    const [editing, setEditing] = useState<AdminNotificationInfo>();
    const [draft, setDraft] = useState<NotificationDraft>(emptyDraft);
    const [formVisible, setFormVisible] = useState(false);
    const [deleting, setDeleting] = useState<AdminNotificationInfo>();
    const [validationAttempted, setValidationAttempted] = useState(false);

    const notificationsQuery = useQuery({
        queryKey: queryKeys.admin.notifications.list(table.queryParams),
        retry: false,
        queryFn: async ({ signal }) => {
            const response = await getAdminNotificationsAsync(
                await getAuthTokenAsync(),
                table.queryParams.search,
                table.queryParams.page,
                table.queryParams.pageSize,
                { signal }
            );
            return assertResponse(response, t("notificationListLoadFailedDescription"));
        }
    });

    const saveMutation = useMutation({
        mutationFn: async ({ editingId, request }: { editingId?: string; request: NotificationWriteRequest }) => {
            const token = await getAuthTokenAsync();
            const response = editingId
                ? await updateAdminNotificationAsync(token, editingId, request)
                : await createAdminNotificationAsync(token, request);
            return assertResponse(response, t("notificationSaveFailedDescription"));
        },
        onSuccess: async (_data, variables) => {
            setFormVisible(false);
            await queryClient.invalidateQueries({ queryKey: queryKeys.admin.notifications.all });
            void notify.success({
                title: t("notificationSaveSucceeded"),
                content: t(variables.editingId ? "notificationUpdatedDescription" : "notificationCreatedDescription"),
                duration: 3000
            });
        },
        onError: (error) => {
            void notify.error({
                title: t("notificationSaveFailed"),
                content: error.message,
                duration: 4000
            });
        }
    });

    const deleteMutation = useMutation({
        mutationFn: async (notification: AdminNotificationInfo) => {
            const response = await deleteAdminNotificationAsync(await getAuthTokenAsync(), notification.id);
            assertOk(response, t("notificationDeleteFailedDescription"));
        },
        onSuccess: async () => {
            setDeleting(undefined);
            if ((notificationsQuery.data?.items.length ?? 0) === 1 && table.page > 1) {
                table.setPage(table.page - 1);
            }
            await queryClient.invalidateQueries({ queryKey: queryKeys.admin.notifications.all });
            void notify.success({
                title: t("notificationDeleteSucceeded"),
                content: t("notificationDeleteSucceededDescription"),
                duration: 3000
            });
        },
        onError: (error) => {
            void notify.error({
                title: t("notificationDeleteFailed"),
                content: error.message,
                duration: 4000
            });
        }
    });

    const isMutating = saveMutation.isPending || deleteMutation.isPending;

    const openCreateDialog = useCallback(() => {
        setEditing(undefined);
        setDraft(emptyDraft);
        setValidationAttempted(false);
        setFormVisible(true);
    }, []);

    const openEditDialog = useCallback((notification: AdminNotificationInfo) => {
        setEditing(notification);
        setDraft({ title: notification.title, author: notification.author, content: notification.content });
        setValidationAttempted(false);
        setFormVisible(true);
    }, []);

    const handleSave = useCallback(() => {
        setValidationAttempted(true);
        const title = draft.title.trim();
        const author = draft.author.trim();
        const content = draft.content.trim();
        if (!title || !author || !content || saveMutation.isPending) return;

        saveMutation.mutate({
            editingId: editing?.id,
            request: { title, author, content }
        });
    }, [draft.author, draft.content, draft.title, editing?.id, saveMutation]);

    const handleDelete = useCallback(() => {
        if (!deleting || deleteMutation.isPending) return;
        deleteMutation.mutate(deleting);
    }, [deleteMutation, deleting]);

    const columns = useMemo(
        () =>
            createAdminNotificationsColumns({
                t,
                onEdit: openEditDialog,
                onDelete: setDeleting
            }),
        [openEditDialog, t]
    );

    const titleFieldId = `${fieldIdPrefix}-title`;
    const authorFieldId = `${fieldIdPrefix}-author`;
    const contentFieldId = `${fieldIdPrefix}-content`;

    return (
        <Space direction="vertical" size="large" className={tableStyles.page}>
            <Alert theme="info" message={t("notificationManagementDescription")} />
            {notificationsQuery.error && (
                <Alert
                    theme="error"
                    title={t("notificationListLoadFailed")}
                    message={notificationsQuery.error.message}
                    operation={<Button onClick={() => void notificationsQuery.refetch()}>{t("retry")}</Button>}
                />
            )}
            <Card>
                <div className={`${tableStyles.toolbar} ${tableStyles.sectionToolbar}`}>
                    <div className={tableStyles.listTitle}>
                        <h2>{t("notification")}</h2>
                        <p>{t("notificationCount", { count: notificationsQuery.data?.totalCount ?? 0 })}</p>
                    </div>
                    <div className={`${tableStyles.toolbarActions} ${styles.notificationsActions}`}>
                        <Input
                            className={`${tableStyles.searchInput} ${styles.notificationsSearch}`}
                            value={table.searchInput}
                            clearable
                            prefixIcon={<SearchIcon />}
                            placeholder={t("searchNotifications")}
                            onChange={table.setSearchInput}
                        />
                        <Button theme="primary" icon={<AddIcon />} onClick={openCreateDialog}>
                            {t("createNotification")}
                        </Button>
                    </div>
                </div>
                <DataTable<AdminNotificationInfo>
                    className={`${styles.managementTable} ${tableStyles.table}`}
                    rowKey="id"
                    loading={notificationsQuery.isLoading || notificationsQuery.isFetching}
                    data={notificationsQuery.data?.items ?? []}
                    columns={columns}
                    tableLayout="fixed"
                    empty={t("noNotifications")}
                    paginationMode="server"
                    pagination={{
                        current: table.pagination.current,
                        pageSize: table.pagination.pageSize,
                        total: notificationsQuery.data?.totalCount ?? 0,
                        pageSizeOptions: [10, 20, 50, 100],
                        showPageSize: true,
                        onChange: table.onPageChange
                    }}
                />
            </Card>

            <Dialog
                visible={formVisible}
                header={t(editing ? "editNotification" : "createNotification")}
                confirmLoading={isMutating}
                closeOnOverlayClick={!isMutating}
                width="min(680px, 92vw)"
                onConfirm={handleSave}
                onClose={() => {
                    if (!isMutating) setFormVisible(false);
                }}>
                <div className={styles.dialogForm}>
                    <div className={styles.field}>
                        <label htmlFor={titleFieldId}>{t("notificationTitle")}</label>
                        <Input
                            maxLength={200}
                            id={titleFieldId}
                            value={draft.title}
                            onChange={(value) => setDraft((current) => ({ ...current, title: value }))}
                        />
                        {validationAttempted && !draft.title.trim() && (
                            <div className={styles.fieldError}>{t("fieldRequired")}</div>
                        )}
                    </div>
                    <div className={styles.field}>
                        <label htmlFor={authorFieldId}>{t("notificationAuthor")}</label>
                        <Input
                            maxLength={200}
                            id={authorFieldId}
                            value={draft.author}
                            onChange={(value) => setDraft((current) => ({ ...current, author: value }))}
                        />
                        {validationAttempted && !draft.author.trim() && (
                            <div className={styles.fieldError}>{t("fieldRequired")}</div>
                        )}
                    </div>
                    <div className={styles.field}>
                        <label htmlFor={contentFieldId}>{t("notificationContent")}</label>
                        <Textarea
                            maxlength={20000}
                            autosize={{ minRows: 6, maxRows: 14 }}
                            id={contentFieldId}
                            value={draft.content}
                            onChange={(value) => setDraft((current) => ({ ...current, content: value }))}
                        />
                        {validationAttempted && !draft.content.trim() && (
                            <div className={styles.fieldError}>{t("fieldRequired")}</div>
                        )}
                    </div>
                </div>
            </Dialog>

            <Dialog
                visible={!!deleting}
                header={t("confirmDeleteNotification")}
                theme="danger"
                confirmLoading={isMutating}
                closeOnOverlayClick={!isMutating}
                onConfirm={handleDelete}
                onClose={() => {
                    if (!isMutating) setDeleting(undefined);
                }}>
                <p>{t("confirmDeleteNotificationDescription", { title: deleting?.title })}</p>
            </Dialog>
        </Space>
    );
}
