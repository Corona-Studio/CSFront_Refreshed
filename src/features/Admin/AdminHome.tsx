"use client";
import { useQuery } from "@tanstack/react-query";
import {
    ChartNoAxesCombined as ChartLineMultiIcon,
    LogIn as LoginIcon,
    Coins as MoneyIcon,
    UserRoundX as UserBlockedIcon,
    Users as UsergroupIcon
} from "lucide-react";
import { Suspense, lazy, useState } from "react";
import { useTranslation } from "react-i18next";

import Board from "@/components/Board";
import { Alert, Button, Select, Skeleton } from "@/components/marathon";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import { getDashboardOverviewAsync } from "@/requests/AdminRequests";
import { assertResponse } from "@/requests/ApiConstants";
import { queryKeys } from "@/requests/queryKeys";

import styles from "./AdminHome.module.css";

const DashboardCharts = lazy(() => import("@/features/Admin/AdminDashboardCharts"));

const metricTitles: Record<string, string> = {
    users: "dashboardUsers",
    sponsors: "dashboardSponsors",
    qqVerified: "dashboardQqVerified",
    devices: "dashboardDevices",
    loginAttempts: "dashboardLoginAttempts",
    failedLogins: "dashboardFailedLogins",
    publishedBuilds: "dashboardPublishedBuilds",
    pendingContributions: "dashboardPendingContributions",
    acceptedContributions: "dashboardAcceptedContributions",
    notifications: "dashboardNotifications"
};

const periodMetricKeys = new Set(["loginAttempts", "failedLogins"]);
const userMetricKeys = new Set(["users", "qqVerified", "devices"]);

function getDashboardItemIcon(dataKey: string) {
    if (userMetricKeys.has(dataKey)) {
        return (
            <div className={styles.iconWrap}>
                <UsergroupIcon className={styles.svgIcon} />
            </div>
        );
    }

    if (dataKey === "sponsors") {
        return (
            <div className={styles.iconWrap}>
                <MoneyIcon className={styles.svgIcon} />
            </div>
        );
    }

    if (dataKey === "loginAttempts") {
        return (
            <div className={styles.iconWrap}>
                <LoginIcon className={styles.svgIcon} />
            </div>
        );
    }

    return (
        <div className={styles.iconWrap}>
            {dataKey === "failedLogins" ? (
                <UserBlockedIcon className={styles.svgIcon} />
            ) : (
                <ChartLineMultiIcon className={styles.svgIcon} />
            )}
        </div>
    );
}

export default function AdminHome() {
    const { t, i18n } = useTranslation();
    const [days, setDays] = useState(30);

    const dashboardItems = useQuery({
        queryKey: queryKeys.admin.dashboard.overview(days),
        staleTime: 60_000,
        queryFn: async ({ signal }) => {
            const response = await getDashboardOverviewAsync(await getAuthTokenAsync(), days, { signal });
            return assertResponse(response, t("backendServerError"));
        }
    });

    return (
        <div className={styles.page}>
            <div className={styles.header}>
                <div>
                    <h1>{t("dashboardTitle")}</h1>
                    <p>{t("dashboardSubtitle")}</p>
                </div>
                <div className={styles.toolbar}>
                    <Select
                        ariaLabel={t("dashboardLoginTrend")}
                        value={days}
                        onChange={(value) => setDays(Number(value))}
                        options={[7, 30, 90].map((value) => ({
                            value,
                            label: t("dashboardDays", { count: value })
                        }))}
                    />
                    <Button loading={dashboardItems.isFetching} onClick={() => void dashboardItems.refetch()}>
                        {t("dashboardRefresh")}
                    </Button>
                </div>
            </div>
            {dashboardItems.data && (
                <p className={styles.updated}>
                    {t("dashboardUpdated", {
                        time: new Date(dashboardItems.data.generatedAt).toLocaleString(
                            i18n.language === "zhCN" ? "zh-CN" : "en-US"
                        ),
                        zone: dashboardItems.data.timeZone
                    })}
                </p>
            )}
            {dashboardItems.error && <Alert theme="error" message={t("backendServerError")} />}

            {dashboardItems.isLoading && <Skeleton />}
            <div className={styles.statsGrid}>
                {!dashboardItems.isLoading &&
                    dashboardItems.data &&
                    dashboardItems.data.metrics.map((boardItem) => {
                        const title = t(metricTitles[boardItem.key] ?? boardItem.key, {
                            defaultValue: boardItem.key
                        });
                        const desc = t(periodMetricKeys.has(boardItem.key) ? "dashboardPeriod" : "dashboardAllTime");
                        return (
                            <div key={boardItem.key}>
                                <Board
                                    title={title}
                                    desc={desc}
                                    count={boardItem.count.toLocaleString()}
                                    Icon={
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <button type="button" aria-label={title}>
                                                    {getDashboardItemIcon(boardItem.key)}
                                                </button>
                                            </TooltipTrigger>
                                            <TooltipContent sideOffset={8}>
                                                {title} · {desc}
                                            </TooltipContent>
                                        </Tooltip>
                                    }
                                />
                            </div>
                        );
                    })}
            </div>

            {dashboardItems.data && (
                <Suspense fallback={<Skeleton />}>
                    <DashboardCharts data={dashboardItems.data} />
                </Suspense>
            )}
        </div>
    );
}
