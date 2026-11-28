"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { Copy as CopyIcon, Search as SearchIcon, User as UserIcon } from "lucide-react";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";

import {
    Alert,
    Avatar,
    Button,
    Card,
    Col,
    DataTable,
    type DataTableColumn,
    Form,
    FormItem,
    type FormProps,
    Input,
    Row,
    Space,
    Tag,
    notify
} from "@/components/marathon";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import { useClipboardCopy } from "@/hooks/useClipboardCopy";
import { useServerTableState } from "@/hooks/useServerTableState";
import {
    type UserSponsorInfo,
    getSponsorUsersAsync,
    querySponsorInfoAsync,
    setUserAsSponsorAsync
} from "@/requests/AdminRequests";
import { ApiError, assertResponse, lxBackendUrl } from "@/requests/ApiConstants";
import { queryKeys } from "@/requests/queryKeys";

import styles from "./AdminSponsor.module.css";
import tableStyles from "./AdminTable.module.css";

function getTrimmedField(fields: Record<string, unknown>, key: string): string {
    const value = fields[key];
    return typeof value === "string" ? value.trim() : "";
}

function formatRedeemTime(t: TFunction, value?: string | null): string {
    return value ? new Date(value).toLocaleString() : t("manualSponsorGrant");
}

function SponsorUserCell({ user, t }: { user: UserSponsorInfo; t: TFunction }) {
    return (
        <div className={styles.tableUser}>
            <Avatar image={`${lxBackendUrl}/Avatar/${encodeURIComponent(user.id)}`} size="40px" />
            <div className={styles.userDetails}>
                <strong>{user.userName || t("unnamedUser")}</strong>
                <span>{user.email?.trim() || t("noEmail")}</span>
                <code title={user.id}>{user.id}</code>
            </div>
        </div>
    );
}

function SponsorOrderNumberCell({
    orderNumber,
    t,
    onCopy
}: {
    orderNumber?: string | null;
    t: TFunction;
    onCopy: (orderNumber: string) => void;
}) {
    if (!orderNumber) {
        return <Tag>{t("manualSponsorGrant")}</Tag>;
    }

    return (
        <button
            type="button"
            className={styles.copyValue}
            title={t("copyOrderNumber")}
            onClick={() => onCopy(orderNumber)}>
            <code>{orderNumber}</code>
            <CopyIcon />
        </button>
    );
}

function SponsorRedeemTimeCell({ redeemTime, t }: { redeemTime?: string | null; t: TFunction }) {
    return <span className={styles.redeemTime}>{formatRedeemTime(t, redeemTime)}</span>;
}

function createAdminSponsorColumns({
    t,
    onCopyOrderNumber
}: {
    t: TFunction;
    onCopyOrderNumber: (orderNumber: string) => void;
}): DataTableColumn<UserSponsorInfo>[] {
    return [
        {
            colKey: "user",
            title: t("userAccount"),
            width: 360,
            cell: ({ row }) => <SponsorUserCell user={row} t={t} />
        },
        {
            colKey: "orderNumber",
            title: t("redeemOrderNumber"),
            width: 250,
            cell: ({ row }) => <SponsorOrderNumberCell orderNumber={row.orderNumber} t={t} onCopy={onCopyOrderNumber} />
        },
        {
            colKey: "redeemTime",
            title: t("redeemTime"),
            width: 200,
            cell: ({ row }) => <SponsorRedeemTimeCell redeemTime={row.redeemTime} t={t} />
        }
    ];
}

export default function AdminSponsor() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const table = useServerTableState({ initialPageSize: 20 });

    const sponsorsQuery = useQuery({
        queryKey: queryKeys.admin.sponsors.list(table.queryParams),
        queryFn: async ({ signal }) => {
            const response = await getSponsorUsersAsync(
                await getAuthTokenAsync(),
                table.queryParams.search,
                table.queryParams.page,
                table.queryParams.pageSize,
                { signal }
            );
            return assertResponse(response, t("sponsorListLoadFailedDescription"));
        }
    });

    const querySponsorMutation = useMutation({
        mutationFn: async (email: string) => {
            const response = await querySponsorInfoAsync(await getAuthTokenAsync(), email);
            if (response.status === 404) {
                throw new ApiError(t("userNotFound"), 404, response.response);
            }
            return assertResponse(response, t("backendServerError"));
        }
    });

    const setSponsorMutation = useMutation({
        mutationFn: async (email: string) => {
            const response = await setUserAsSponsorAsync(await getAuthTokenAsync(), email);
            if (response.status === 400) {
                throw new ApiError(t("userAlreadySponsor"), 400, response.response);
            }
            if (response.status === 404) {
                throw new ApiError(t("userNotFound"), 404, response.response);
            }
            return assertResponse(response, t("backendServerError"));
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: queryKeys.admin.sponsors.all });
            void notify.success({
                title: t("setSponsorSucceeded"),
                content: t("setSponsorSucceededDescription"),
                duration: 3000
            });
        },
        onError: (error) => {
            void notify.error({
                title: t("setSponsorFailed"),
                content: error.message,
                duration: 3000
            });
        }
    });

    const { copy: copyOrderNumber } = useClipboardCopy({
        onSuccess: (orderNumber) => {
            void notify.success({
                title: t("orderNumberCopied"),
                content: orderNumber,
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

    const handleCopyOrderNumber = useCallback(
        (orderNumber: string) => {
            void copyOrderNumber(orderNumber);
        },
        [copyOrderNumber]
    );

    const onQuerySponsorSubmit: FormProps["onSubmit"] = (event) => {
        if (event.validateResult !== true) return;
        const email = getTrimmedField(event.fields, "email");
        if (!email) return;
        querySponsorMutation.reset();
        querySponsorMutation.mutate(email);
    };

    const onSetSponsorSubmit: FormProps["onSubmit"] = (event) => {
        if (event.validateResult !== true) return;
        const email = getTrimmedField(event.fields, "email");
        if (!email) return;
        setSponsorMutation.mutate(email);
    };

    const columns = useMemo(
        () => createAdminSponsorColumns({ t, onCopyOrderNumber: handleCopyOrderNumber }),
        [handleCopyOrderNumber, t]
    );

    const userInfo = querySponsorMutation.data;
    const totalCount = sponsorsQuery.data?.totalCount ?? 0;

    return (
        <Space direction="vertical" size="large" className={tableStyles.page}>
            <Row className={styles.formGrid}>
                <Col span={12} md={6}>
                    <Card
                        className={styles.formCard}
                        title={t("querySponsorInfo")}
                        subtitle={t("querySponsorInfoDescription")}>
                        <Form onSubmit={onQuerySponsorSubmit}>
                            <FormItem
                                name="email"
                                rules={[
                                    { required: true, message: t("userNameOrEmail") },
                                    { whitespace: true, message: t("userNameOrEmail") }
                                ]}>
                                <Input
                                    disabled={querySponsorMutation.isPending}
                                    clearable
                                    prefixIcon={<UserIcon />}
                                    placeholder={t("userNameOrEmail")}
                                />
                            </FormItem>
                            <div className={styles.formActions}>
                                <Button loading={querySponsorMutation.isPending} theme="primary" type="submit">
                                    {t("query")}
                                </Button>
                            </div>
                        </Form>
                    </Card>
                </Col>
                <Col span={12} md={6}>
                    <Card
                        className={styles.formCard}
                        title={t("setUserAsSponsor")}
                        subtitle={t("setUserAsSponsorDescription")}>
                        <Form onSubmit={onSetSponsorSubmit}>
                            <FormItem
                                name="email"
                                rules={[
                                    { required: true, message: t("userNameOrEmail") },
                                    { whitespace: true, message: t("userNameOrEmail") }
                                ]}>
                                <Input
                                    disabled={setSponsorMutation.isPending}
                                    clearable
                                    prefixIcon={<UserIcon />}
                                    placeholder={t("userNameOrEmail")}
                                />
                            </FormItem>
                            <div className={styles.formActions}>
                                <Button loading={setSponsorMutation.isPending} theme="danger" type="submit">
                                    {t("submit")}
                                </Button>
                            </div>
                        </Form>
                    </Card>
                </Col>
            </Row>

            {querySponsorMutation.error && <Alert theme="error" message={querySponsorMutation.error.message} />}

            {userInfo && (
                <Card className={styles.resultCard} title={t("queriedSponsorInfo")}>
                    <div className={styles.userResult}>
                        <Avatar image={`${lxBackendUrl}/Avatar/${encodeURIComponent(userInfo.id)}`} size="56px" />
                        <div className={styles.userDetails}>
                            <strong>{userInfo.userName}</strong>
                            <span>{userInfo.email?.trim() || t("noEmail")}</span>
                            <code title={userInfo.id}>{userInfo.id}</code>
                        </div>
                        <div className={styles.queryMetadata}>
                            <div>
                                <span>{t("redeemOrderNumber")}</span>
                                <strong>{userInfo.orderNumber ?? t("noRedeemRecord")}</strong>
                            </div>
                            <div>
                                <span>{t("redeemTime")}</span>
                                <strong>
                                    {userInfo.redeemTime
                                        ? formatRedeemTime(t, userInfo.redeemTime)
                                        : t(userInfo.isPaid ? "manualSponsorGrant" : "noRedeemRecord")}
                                </strong>
                            </div>
                        </div>
                        <Tag theme={userInfo.isPaid ? "success" : "warning"}>
                            {t(userInfo.isPaid ? "isPaid" : "notPay")}
                        </Tag>
                    </div>
                </Card>
            )}

            {sponsorsQuery.error && (
                <Alert
                    theme="error"
                    title={t("sponsorListLoadFailed")}
                    message={sponsorsQuery.error.message}
                    operation={<Button onClick={() => void sponsorsQuery.refetch()}>{t("retry")}</Button>}
                />
            )}

            <Card className={tableStyles.tableCard}>
                <div className={`${tableStyles.toolbar} ${tableStyles.cardToolbar}`}>
                    <div className={tableStyles.listTitle}>
                        <h3>{t("sponsoredUsers")}</h3>
                        <span>{t("sponsorCount", { count: totalCount.toLocaleString() })}</span>
                    </div>
                    <Input
                        className={tableStyles.searchInput}
                        value={table.searchInput}
                        clearable
                        prefixIcon={<SearchIcon />}
                        placeholder={t("searchSponsors")}
                        onChange={table.setSearchInput}
                    />
                </div>
                <DataTable<UserSponsorInfo>
                    className={`${styles.sponsorsTable} ${tableStyles.table}`}
                    rowKey="id"
                    loading={sponsorsQuery.isLoading || sponsorsQuery.isFetching}
                    data={sponsorsQuery.data?.items ?? []}
                    columns={columns}
                    tableLayout="fixed"
                    empty={t("noSponsors")}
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
        </Space>
    );
}
