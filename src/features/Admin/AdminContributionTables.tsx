"use client";
import type { TFunction } from "i18next";
import {
    Trash2 as DeleteIcon,
    ExternalLink as LinkIcon,
    Star as StarIcon,
    Languages as TranslateIcon,
    UserRoundX as UserBlockedIcon
} from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { Button, Card, DataTable, type DataTableColumn, Space } from "@/components/marathon";
import type { ContributionType, PendingContributionAction } from "@/features/Admin/AdminContributionActionDialog";
import { getSafeHttpUrl } from "@/features/Admin/contributionLink";
import type {
    PendingContributionDetail,
    ThirdPartyInfoRatingRecord,
    UserContributedLink,
    UserContributedTag,
    UserContributedTranslation,
    UserContributionBase
} from "@/requests/AdminRequests";

import styles from "./AdminContributions.module.css";
import tableStyles from "./AdminTable.module.css";

interface ContributionTableHandlers {
    t: TFunction;
    onAdopt: (type: ContributionType, value: string) => void;
    onRequestAction: (action: PendingContributionAction) => void;
}

export function ContributionLinkCell({ link }: { link?: string }) {
    const trimmed = link?.trim();
    if (!trimmed) return "-";

    const safeHref = getSafeHttpUrl(trimmed);
    if (!safeHref) return <span>{trimmed}</span>;

    return (
        <a href={safeHref} target="_blank" rel="noopener noreferrer">
            {trimmed}
        </a>
    );
}

function ContributionActionsCell({
    row,
    type,
    value,
    t,
    onAdopt,
    onRequestAction
}: {
    row: UserContributionBase;
    type: ContributionType;
    value?: string;
    t: TFunction;
    onAdopt: (type: ContributionType, value: string) => void;
    onRequestAction: (action: PendingContributionAction) => void;
}) {
    const adoptedValue = value?.trim();

    return (
        <div className={styles.actionGroup}>
            <Button
                size="small"
                variant="outline"
                theme="primary"
                disabled={!adoptedValue}
                onClick={() => {
                    if (adoptedValue) onAdopt(type, adoptedValue);
                }}>
                {t("adoptContribution")}
            </Button>
            <Button
                size="small"
                variant="outline"
                theme="danger"
                icon={<DeleteIcon />}
                onClick={() => onRequestAction({ kind: "delete", contributionType: type, contributionId: row.id })}>
                {t("delete")}
            </Button>
            <Button
                size="small"
                variant="outline"
                theme="danger"
                icon={<UserBlockedIcon />}
                onClick={() => onRequestAction({ kind: "ban", userId: row.userId, userName: row.userName })}>
                {t("banUser")}
            </Button>
        </div>
    );
}

function RatingScoreCell({ rate }: { rate: number }) {
    return (
        <Space size="small">
            <StarIcon />
            <span>{rate}</span>
        </Space>
    );
}

function RatingBanButtonCell({
    row,
    t,
    onRequestAction
}: {
    row: ThirdPartyInfoRatingRecord;
    t: TFunction;
    onRequestAction: (action: PendingContributionAction) => void;
}) {
    return (
        <Button
            size="small"
            variant="outline"
            theme="danger"
            icon={<UserBlockedIcon />}
            onClick={() => onRequestAction({ kind: "ban", userId: row.userId, userName: row.userName })}>
            {t("banUser")}
        </Button>
    );
}

function createTranslationColumns({
    t,
    onAdopt,
    onRequestAction
}: ContributionTableHandlers): DataTableColumn<UserContributedTranslation>[] {
    return [
        { colKey: "userName", title: t("contributor"), width: 180 },
        { colKey: "userId", title: t("userId"), width: 280 },
        { colKey: "translatedName", title: t("suggestedTranslation"), width: 220 },
        {
            colKey: "actions",
            title: t("actions"),
            width: 300,
            cell: ({ row }) => (
                <ContributionActionsCell
                    row={row}
                    type="translation"
                    value={row.translatedName}
                    t={t}
                    onAdopt={onAdopt}
                    onRequestAction={onRequestAction}
                />
            )
        }
    ];
}

function createLinkColumns({
    t,
    onAdopt,
    onRequestAction
}: ContributionTableHandlers): DataTableColumn<UserContributedLink>[] {
    return [
        { colKey: "userName", title: t("contributor"), width: 180 },
        { colKey: "userId", title: t("userId"), width: 280 },
        {
            colKey: "link",
            title: t("contributedLink"),
            width: 320,
            cell: ({ row }) => <ContributionLinkCell link={row.link} />
        },
        {
            colKey: "actions",
            title: t("actions"),
            width: 300,
            cell: ({ row }) => (
                <ContributionActionsCell
                    row={row}
                    type="link"
                    value={row.link}
                    t={t}
                    onAdopt={onAdopt}
                    onRequestAction={onRequestAction}
                />
            )
        }
    ];
}

function createTagColumns({
    t,
    onAdopt,
    onRequestAction
}: ContributionTableHandlers): DataTableColumn<UserContributedTag>[] {
    return [
        { colKey: "userName", title: t("contributor"), width: 180 },
        { colKey: "userId", title: t("userId"), width: 280 },
        { colKey: "value", title: t("contributedTag"), width: 220 },
        {
            colKey: "actions",
            title: t("actions"),
            width: 300,
            cell: ({ row }) => (
                <ContributionActionsCell
                    row={row}
                    type="tag"
                    value={row.value}
                    t={t}
                    onAdopt={onAdopt}
                    onRequestAction={onRequestAction}
                />
            )
        }
    ];
}

function createRatingColumns({
    t,
    onRequestAction
}: Pick<ContributionTableHandlers, "t" | "onRequestAction">): DataTableColumn<ThirdPartyInfoRatingRecord>[] {
    return [
        { colKey: "userName", title: t("contributor"), width: 180 },
        { colKey: "userId", title: t("userId"), width: 280 },
        {
            colKey: "rate",
            title: t("userRating"),
            width: 120,
            cell: ({ row }) => <RatingScoreCell rate={row.rate} />
        },
        {
            colKey: "actions",
            title: t("actions"),
            width: 150,
            cell: ({ row }) => <RatingBanButtonCell row={row} t={t} onRequestAction={onRequestAction} />
        }
    ];
}

export function AdminContributionTables({
    detail,
    onAdopt,
    onRequestAction
}: {
    detail: PendingContributionDetail;
    onAdopt: (type: ContributionType, value: string) => void;
    onRequestAction: (action: PendingContributionAction) => void;
}) {
    const { t } = useTranslation();

    const translationColumns = useMemo(
        () => createTranslationColumns({ t, onAdopt, onRequestAction }),
        [onAdopt, onRequestAction, t]
    );
    const linkColumns = useMemo(
        () => createLinkColumns({ t, onAdopt, onRequestAction }),
        [onAdopt, onRequestAction, t]
    );
    const tagColumns = useMemo(() => createTagColumns({ t, onAdopt, onRequestAction }), [onAdopt, onRequestAction, t]);
    const ratingColumns = useMemo(() => createRatingColumns({ t, onRequestAction }), [onRequestAction, t]);

    const tableClassName = `${tableStyles.table} ${styles.contributionsTable}`;

    return (
        <>
            {detail.translations.length > 0 && (
                <Card>
                    <div className={styles.sectionTitle}>
                        <h3>
                            <TranslateIcon /> {t("translationContributions")}
                        </h3>
                        <p>{t("translationContributionDescription")}</p>
                    </div>
                    <DataTable<UserContributedTranslation>
                        className={tableClassName}
                        rowKey="id"
                        data={detail.translations}
                        columns={translationColumns}
                    />
                </Card>
            )}

            {detail.links.length > 0 && (
                <Card>
                    <div className={styles.sectionTitle}>
                        <h3>
                            <LinkIcon /> {t("linkContributions")}
                        </h3>
                    </div>
                    <DataTable<UserContributedLink>
                        className={tableClassName}
                        rowKey="id"
                        data={detail.links}
                        columns={linkColumns}
                    />
                </Card>
            )}

            {detail.tags.length > 0 && (
                <Card>
                    <div className={styles.sectionTitle}>
                        <h3>{t("tagContributions")}</h3>
                    </div>
                    <DataTable<UserContributedTag>
                        className={tableClassName}
                        rowKey="id"
                        data={detail.tags}
                        columns={tagColumns}
                    />
                </Card>
            )}

            {detail.ratings.length > 0 && (
                <Card>
                    <div className={styles.sectionTitle}>
                        <h3>
                            <StarIcon /> {t("ratingContributions")}
                        </h3>
                    </div>
                    <DataTable<ThirdPartyInfoRatingRecord>
                        className={tableClassName}
                        rowKey="id"
                        data={detail.ratings}
                        columns={ratingColumns}
                    />
                </Card>
            )}
        </>
    );
}
