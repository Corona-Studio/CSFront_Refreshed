"use client";
import { useQuery } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import {
    ChevronRight as ChevronRightIcon,
    GitCommitHorizontal as GitRepositoryCommitsIcon,
    Search as SearchIcon,
    Star as StarIcon
} from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { Alert, Button, Card, DataTable, type DataTableColumn, Input, Space, Tag } from "@/components/marathon";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import { useNavigate } from "@/lib/navigation";
import { type PendingContributionSummary, getPendingContributionsAsync } from "@/requests/AdminRequests";
import { assertResponse } from "@/requests/ApiConstants";
import { queryKeys } from "@/requests/queryKeys";

import styles from "./AdminContributions.module.css";
import tableStyles from "./AdminTable.module.css";

function ContributionResourceCell({ row, t }: { row: PendingContributionSummary; t: TFunction }) {
    return (
        <div className={styles.resourceCell}>
            <strong>{row.originalName}</strong>
            <span className={styles.muted}>{row.translatedName || t("notTranslated")}</span>
            <code className={styles.ellipsis}>{row.id}</code>
        </div>
    );
}

function ContributionCountCell({ count }: { count: number }) {
    return <Tag theme={count > 0 ? "primary" : "default"}>{count}</Tag>;
}

function ContributionRatingCell({ rating, t }: { rating: number; t: TFunction }) {
    if (rating <= 0) {
        return <span className={styles.muted}>{t("noRating")}</span>;
    }

    return (
        <Space size="small">
            <StarIcon />
            <span>{rating.toFixed(1)}</span>
        </Space>
    );
}

function ContributionReviewButtonCell({
    resourceId,
    t,
    onReview
}: {
    resourceId: string;
    t: TFunction;
    onReview: (resourceId: string) => void;
}) {
    return (
        <Button variant="outline" icon={<ChevronRightIcon />} onClick={() => onReview(resourceId)}>
            {t("review")}
        </Button>
    );
}

function createAdminContributionsColumns({
    t,
    onReview
}: {
    t: TFunction;
    onReview: (resourceId: string) => void;
}): DataTableColumn<PendingContributionSummary>[] {
    return [
        {
            colKey: "resource",
            title: t("contributionResource"),
            width: 330,
            cell: ({ row }) => <ContributionResourceCell row={row} t={t} />
        },
        {
            colKey: "contributionCount",
            title: t("submissionCount"),
            width: 140,
            sorter: (left, right) => left.contributionCount - right.contributionCount,
            cell: ({ row }) => <ContributionCountCell count={row.contributionCount} />
        },
        {
            colKey: "rating",
            title: t("userRating"),
            width: 140,
            sorter: (left, right) => left.rating - right.rating,
            cell: ({ row }) => <ContributionRatingCell rating={row.rating} t={t} />
        },
        {
            colKey: "actions",
            title: t("actions"),
            width: 120,
            cell: ({ row }) => <ContributionReviewButtonCell resourceId={row.id} t={t} onReview={onReview} />
        }
    ];
}

export default function AdminContributions() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchText, setSearchText] = useState("");
    const [pagination, setPagination] = useState({ current: 1, pageSize: 15 });

    const contributionsQuery = useQuery({
        queryKey: queryKeys.admin.contributions.list(),
        retry: false,
        queryFn: async ({ signal }) => {
            const response = await getPendingContributionsAsync(await getAuthTokenAsync(), { signal });
            return assertResponse(response, t("contributionListLoadFailedDescription"));
        }
    });

    const handleReview = useCallback(
        (resourceId: string) => {
            navigate(`/admin/contributions/${encodeURIComponent(resourceId)}`);
        },
        [navigate]
    );

    const filteredContributions = useMemo(() => {
        const keyword = searchText.trim().toLocaleLowerCase();
        const sorted = [...(contributionsQuery.data ?? [])].sort(
            (left, right) => right.contributionCount - left.contributionCount || right.rating - left.rating
        );

        if (!keyword) return sorted;

        return sorted.filter((item) =>
            [item.id, item.originalName, item.translatedName ?? ""].join(" ").toLocaleLowerCase().includes(keyword)
        );
    }, [contributionsQuery.data, searchText]);

    const stats = useMemo(
        () => ({
            resources: contributionsQuery.data?.length ?? 0,
            submissions: contributionsQuery.data?.reduce((total, item) => total + item.contributionCount, 0) ?? 0,
            rated: contributionsQuery.data?.filter((item) => item.rating > 0).length ?? 0
        }),
        [contributionsQuery.data]
    );

    const columns = useMemo(() => createAdminContributionsColumns({ t, onReview: handleReview }), [handleReview, t]);

    return (
        <Space direction="vertical" size="large" className={tableStyles.page}>
            <Alert theme="info" message={t("contributionManagementDescription")} />
            {contributionsQuery.error && (
                <Alert
                    theme="error"
                    title={t("contributionListLoadFailed")}
                    message={contributionsQuery.error.message}
                    operation={<Button onClick={() => void contributionsQuery.refetch()}>{t("retry")}</Button>}
                />
            )}
            <div className={styles.statsGrid}>
                <div className={styles.statCard}>
                    <GitRepositoryCommitsIcon />
                    <div>
                        <strong>{stats.resources}</strong>
                        <span>{t("pendingResources")}</span>
                    </div>
                </div>
                <div className={styles.statCard}>
                    <ChevronRightIcon />
                    <div>
                        <strong>{stats.submissions}</strong>
                        <span>{t("totalSubmissions")}</span>
                    </div>
                </div>
                <div className={styles.statCard}>
                    <StarIcon />
                    <div>
                        <strong>{stats.rated}</strong>
                        <span>{t("ratedResources")}</span>
                    </div>
                </div>
            </div>
            <Card>
                <div className={`${tableStyles.toolbar} ${tableStyles.sectionToolbar}`}>
                    <div className={tableStyles.listTitle}>
                        <h3>{t("pendingContributionList")}</h3>
                        <p>{t("pendingContributionCount", { count: filteredContributions.length })}</p>
                    </div>
                    <Input
                        className={`${tableStyles.searchInput} ${styles.contributionsSearch}`}
                        value={searchText}
                        clearable
                        prefixIcon={<SearchIcon />}
                        placeholder={t("searchContributions")}
                        onChange={(value) => {
                            setSearchText(value);
                            setPagination((current) => ({ ...current, current: 1 }));
                        }}
                    />
                </div>
                <DataTable<PendingContributionSummary>
                    className={`${tableStyles.table} ${styles.contributionsTable}`}
                    rowKey="id"
                    loading={contributionsQuery.isLoading}
                    data={filteredContributions}
                    columns={columns}
                    tableLayout="fixed"
                    empty={t("noPendingContributions")}
                    paginationMode="client"
                    pagination={{
                        current: pagination.current,
                        pageSize: pagination.pageSize,
                        total: filteredContributions.length,
                        pageSizeOptions: [10, 15, 20, 50],
                        showPageSize: true,
                        onChange: ({ current, pageSize }) => setPagination({ current, pageSize })
                    }}
                />
            </Card>
        </Space>
    );
}
