"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { Download as DownloadIcon, RefreshCw as RefreshIcon, Search as SearchIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { Alert, Button, Card, DataTable, type DataTableColumn, Input, Space, notify } from "@/components/marathon";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import {
    type AdminBuildInfo,
    downloadAdminBuildAsync,
    getAdminBuildsAsync,
    refreshBuildCacheAsync,
    setBuildPublishedAsync
} from "@/requests/AdminRequests";
import { ApiError, assertResponse } from "@/requests/ApiConstants";
import { queryKeys } from "@/requests/queryKeys";

import styles from "./AdminBuilds.module.css";
import tableStyles from "./AdminTable.module.css";

function BuildInfoCell({ build, t }: { build: AdminBuildInfo; t: TFunction }) {
    return (
        <div className={styles.buildInfo}>
            <div className={styles.buildTitle}>
                <span>{build.branch}</span>
                <span className={styles.channel}>{t(build.channel === 0 ? "stable" : "preview")}</span>
            </div>
            <span className={styles.secondaryText}>{new Date(build.releaseDate).toLocaleString()}</span>
        </div>
    );
}

function BuildTargetCell({ build }: { build: AdminBuildInfo }) {
    return (
        <div className={styles.targetInfo}>
            <code>{build.framework}</code>
            <span className={styles.targetSeparator}>·</span>
            <code>{build.runtime}</code>
        </div>
    );
}

function BuildDownloadCell({
    build,
    downloading,
    t,
    onDownload
}: {
    build: AdminBuildInfo;
    downloading: boolean;
    t: TFunction;
    onDownload: (build: AdminBuildInfo) => void;
}) {
    return (
        <Button
            theme="primary"
            variant="text"
            icon={<DownloadIcon />}
            loading={downloading}
            disabled={downloading}
            onClick={() => onDownload(build)}>
            {t("download")}
        </Button>
    );
}

function BuildPublishSwitchCell({
    build,
    updating,
    t,
    onTogglePublished
}: {
    build: AdminBuildInfo;
    updating: boolean;
    t: TFunction;
    onTogglePublished: (build: AdminBuildInfo, isPublished: boolean) => void;
}) {
    return (
        <div className={styles.pushControl}>
            <button
                type="button"
                role="switch"
                aria-label={t("pushToUsers")}
                aria-checked={build.isPublished}
                className={`${styles.deliverySwitch} ${build.isPublished ? styles.deliverySwitchEnabled : ""} ${updating ? styles.deliverySwitchLoading : ""}`}
                disabled={updating}
                onClick={() => onTogglePublished(build, !build.isPublished)}>
                <span className={styles.deliverySwitchThumb} />
            </button>
            <span className={build.isPublished ? styles.enabledText : styles.disabledText}>
                {t(build.isPublished ? "enabled" : "disabled")}
            </span>
        </div>
    );
}

function createAdminBuildsColumns({
    t,
    downloadingBuildIds,
    updatingBuildIds,
    onDownload,
    onTogglePublished
}: {
    t: TFunction;
    downloadingBuildIds: ReadonlySet<string>;
    updatingBuildIds: ReadonlySet<string>;
    onDownload: (build: AdminBuildInfo) => void;
    onTogglePublished: (build: AdminBuildInfo, isPublished: boolean) => void;
}): DataTableColumn<AdminBuildInfo>[] {
    return [
        {
            colKey: "build",
            title: t("buildInfo"),
            width: 260,
            cell: ({ row }) => <BuildInfoCell build={row} t={t} />
        },
        {
            colKey: "target",
            title: t("buildTarget"),
            width: 240,
            cell: ({ row }) => <BuildTargetCell build={row} />
        },
        {
            colKey: "download",
            title: t("download"),
            width: 120,
            cell: ({ row }) => (
                <BuildDownloadCell
                    build={row}
                    downloading={downloadingBuildIds.has(row.id)}
                    t={t}
                    onDownload={onDownload}
                />
            )
        },
        {
            colKey: "isPublished",
            title: t("pushToUsers"),
            width: 128,
            cell: ({ row }) => (
                <BuildPublishSwitchCell
                    build={row}
                    updating={updatingBuildIds.has(row.id)}
                    t={t}
                    onTogglePublished={onTogglePublished}
                />
            )
        }
    ];
}

export default function AdminBuilds() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const [updatingBuildIds, setUpdatingBuildIds] = useState<Set<string>>(() => new Set());
    const [downloadingBuildIds, setDownloadingBuildIds] = useState<Set<string>>(() => new Set());
    const [searchText, setSearchText] = useState("");
    const [pagination, setPagination] = useState({ current: 1, pageSize: 15 });

    const buildsQueryKey = queryKeys.admin.builds.list();

    const buildsQuery = useQuery({
        queryKey: buildsQueryKey,
        queryFn: async ({ signal }) => {
            const response = await getAdminBuildsAsync(await getAuthTokenAsync(), { signal });
            return assertResponse(response, t("backendServerError"));
        }
    });

    const downloadBuildMutation = useMutation({
        mutationFn: async (build: AdminBuildInfo) => {
            const response = await downloadAdminBuildAsync(await getAuthTokenAsync(), build.id);
            if (response.status === 404) {
                throw new ApiError(t("buildDownloadNotFound"), 404, response.response);
            }
            return assertResponse(response, t("buildDownloadFailedDescription"));
        },
        onMutate: (build) => {
            setDownloadingBuildIds((ids) => new Set(ids).add(build.id));
        },
        onSuccess: (blob, build) => {
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `${build.framework}.${build.runtime}.${build.id}.zip`.replace(/[\\/:*?"<>|]/g, "_");
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        },
        onError: (error) => {
            void notify.error({
                title: t("buildDownloadFailed"),
                content: error.message,
                duration: 3000
            });
        },
        onSettled: (_data, _error, build) => {
            setDownloadingBuildIds((ids) => {
                const nextIds = new Set(ids);
                nextIds.delete(build.id);
                return nextIds;
            });
        }
    });

    const setPublishedMutation = useMutation({
        mutationFn: async ({ build, isPublished }: { build: AdminBuildInfo; isPublished: boolean }) => {
            const response = await setBuildPublishedAsync(await getAuthTokenAsync(), build, isPublished);
            if (response.status === 404) {
                throw new ApiError(t("buildNoLongerExists"), 404, response.response);
            }
            return assertResponse(response, t("buildUpdateFailedDescription"));
        },
        onMutate: ({ build }) => {
            setUpdatingBuildIds((ids) => new Set(ids).add(build.id));
        },
        onSuccess: (updatedBuild, { build, isPublished }) => {
            queryClient.setQueryData<AdminBuildInfo[]>(buildsQueryKey, (builds) =>
                builds?.map((item) => (item.id === build.id ? updatedBuild : item))
            );
            void notify.success({
                title: t("buildUpdateSucceeded"),
                content: isPublished ? t("buildEnabledDescription") : t("buildDisabledDescription"),
                duration: 3000
            });
        },
        onError: async (error) => {
            await queryClient.invalidateQueries({ queryKey: buildsQueryKey });
            void notify.error({
                title: t("buildUpdateFailed"),
                content: error.message,
                duration: 3000
            });
        },
        onSettled: (_data, _error, { build }) => {
            setUpdatingBuildIds((ids) => {
                const nextIds = new Set(ids);
                nextIds.delete(build.id);
                return nextIds;
            });
        }
    });

    const refreshCacheMutation = useMutation({
        mutationFn: async () => {
            const response = await refreshBuildCacheAsync(await getAuthTokenAsync());
            return assertResponse(response, t("buildCacheRefreshFailedDescription"));
        },
        onSuccess: async (result) => {
            await queryClient.invalidateQueries({ queryKey: buildsQueryKey });
            void notify.success({
                title: t("buildCacheRefreshSucceeded"),
                content: t("buildCacheRefreshSucceededDescription", { count: result.buildCount }),
                duration: 3000
            });
        },
        onError: (error) => {
            void notify.error({
                title: t("buildCacheRefreshFailed"),
                content: error.message,
                duration: 3000
            });
        }
    });

    const handleDownload = useCallback(
        (build: AdminBuildInfo) => {
            downloadBuildMutation.mutate(build);
        },
        [downloadBuildMutation]
    );

    const handleTogglePublished = useCallback(
        (build: AdminBuildInfo, isPublished: boolean) => {
            setPublishedMutation.mutate({ build, isPublished });
        },
        [setPublishedMutation]
    );

    const filteredBuilds = useMemo(() => {
        const keyword = searchText.trim().toLocaleLowerCase();
        if (!keyword) return buildsQuery.data ?? [];

        return (buildsQuery.data ?? []).filter((build) =>
            [build.id, build.branch, build.framework, build.runtime, build.releaseNote]
                .join(" ")
                .toLocaleLowerCase()
                .includes(keyword)
        );
    }, [buildsQuery.data, searchText]);

    const columns = useMemo(
        () =>
            createAdminBuildsColumns({
                t,
                downloadingBuildIds,
                updatingBuildIds,
                onDownload: handleDownload,
                onTogglePublished: handleTogglePublished
            }),
        [downloadingBuildIds, handleDownload, handleTogglePublished, t, updatingBuildIds]
    );

    return (
        <Space direction="vertical" size="large" className={tableStyles.page}>
            {buildsQuery.error && <Alert theme="error" message={t("backendServerError")} />}
            <Card className={tableStyles.tableCard}>
                <div className={`${tableStyles.toolbar} ${tableStyles.cardToolbar} ${styles.buildsToolbar}`}>
                    <div className={tableStyles.listTitle}>
                        <h3>{t("allBuilds")}</h3>
                        <p>
                            {t("buildCount", { count: filteredBuilds.length })} · {t("buildManagementDescription")}
                        </p>
                    </div>
                    <div className={`${tableStyles.toolbarActions} ${styles.buildsToolbarActions}`}>
                        <Input
                            className={`${tableStyles.searchInput} ${styles.buildsSearch}`}
                            value={searchText}
                            clearable
                            prefixIcon={<SearchIcon />}
                            placeholder={t("searchBuilds")}
                            onChange={(value) => {
                                setSearchText(value);
                                setPagination((current) => ({ ...current, current: 1 }));
                            }}
                        />
                        <Button
                            className={styles.refreshButton}
                            theme="default"
                            variant="outline"
                            icon={<RefreshIcon />}
                            loading={refreshCacheMutation.isPending}
                            onClick={() => refreshCacheMutation.mutate()}>
                            {t("refreshBuildCacheNow")}
                        </Button>
                    </div>
                </div>
                <DataTable<AdminBuildInfo>
                    className={`${tableStyles.table} ${styles.buildTable}`}
                    rowKey="id"
                    loading={buildsQuery.isLoading}
                    data={filteredBuilds}
                    columns={columns}
                    tableLayout="fixed"
                    empty={t("noMatchingBuilds")}
                    paginationMode="client"
                    pagination={{
                        current: pagination.current,
                        pageSize: pagination.pageSize,
                        total: filteredBuilds.length,
                        pageSizeOptions: [10, 15, 20, 50],
                        showPageSize: true,
                        onChange: ({ current, pageSize }) => setPagination({ current, pageSize })
                    }}
                />
            </Card>
        </Space>
    );
}
