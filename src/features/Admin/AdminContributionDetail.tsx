"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Undo2 as RollbackIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Alert, Button, Loading, Space, notify } from "@/components/marathon";
import { AdminContributionAcceptForm } from "@/features/Admin/AdminContributionAcceptForm";
import {
    AdminContributionActionDialog,
    type ContributionType,
    type PendingContributionAction
} from "@/features/Admin/AdminContributionActionDialog";
import { AdminContributionTables } from "@/features/Admin/AdminContributionTables";
import {
    type ContributionAcceptFormErrors,
    getSafeHttpUrl,
    mergeContributionTag,
    parseContributionTags,
    validateContributionAcceptForm
} from "@/features/Admin/contributionLink";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import { useNavigate } from "@/lib/navigation";
import {
    acceptContributionAsync,
    banContributionUserAsync,
    deleteContributionItemAsync,
    getPendingContributionDetailAsync
} from "@/requests/AdminRequests";
import { ApiError, assertOk, assertResponse } from "@/requests/ApiConstants";
import { queryKeys } from "@/requests/queryKeys";

import styles from "./AdminContributions.module.css";
import tableStyles from "./AdminTable.module.css";

export default function AdminContributionDetail() {
    const { t } = useTranslation();
    const params = useParams<{ resourceId?: string }>();
    const resourceId = typeof params?.resourceId === "string" ? params.resourceId : "";
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const initializedResourceId = useRef<string | undefined>(undefined);
    const [translatedName, setTranslatedName] = useState("");
    const [link, setLink] = useState("");
    const [tags, setTags] = useState("");
    const [validationErrors, setValidationErrors] = useState<ContributionAcceptFormErrors>({});
    const [pendingAction, setPendingAction] = useState<PendingContributionAction>();

    const detailQueryKey = queryKeys.admin.contributions.detail(resourceId);

    const detailQuery = useQuery({
        queryKey: detailQueryKey,
        enabled: resourceId.length > 0,
        retry: false,
        queryFn: async ({ signal }) => {
            const response = await getPendingContributionDetailAsync(await getAuthTokenAsync(), resourceId, { signal });
            if (response.status === 404) {
                throw new ApiError(t("contributionNotFound"), 404, response.response);
            }
            return assertResponse(response, t("contributionDetailLoadFailedDescription"));
        }
    });

    useEffect(() => {
        const detail = detailQuery.data;
        if (!detail || initializedResourceId.current === detail.resourceId) return;

        initializedResourceId.current = detail.resourceId;
        setTranslatedName(detail.translatedName ?? detail.translations[0]?.translatedName ?? "");
        setLink(detail.links.find((item) => getSafeHttpUrl(item.link))?.link?.trim() ?? "");
        setTags(
            [
                ...new Set(detail.tags.map((item) => item.value?.trim()).filter((value): value is string => !!value))
            ].join(", ")
        );
    }, [detailQuery.data]);

    const deleteMutation = useMutation({
        mutationFn: async ({
            contributionType,
            contributionId
        }: {
            contributionType: ContributionType;
            contributionId: string;
        }) => {
            const response = await deleteContributionItemAsync(
                await getAuthTokenAsync(),
                contributionType,
                contributionId
            );
            assertOk(response, t("deleteContributionFailedDescription"));
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: detailQueryKey }),
                queryClient.invalidateQueries({ queryKey: queryKeys.admin.contributions.list() })
            ]);
            void notify.success({
                title: t("deleteContributionSucceeded"),
                content: t("deleteContributionSucceededDescription"),
                duration: 3000
            });
        },
        onError: (error) => {
            void notify.error({
                title: t("deleteContributionFailed"),
                content: error.message,
                duration: 4000
            });
        },
        onSettled: () => {
            setPendingAction(undefined);
        }
    });

    const banMutation = useMutation({
        mutationFn: async ({ userId }: { userId: string; userName: string }) => {
            const response = await banContributionUserAsync(await getAuthTokenAsync(), userId);
            if (response.status === 400) {
                throw new ApiError(t("userAlreadyBanned"), 400, response.response);
            }
            assertOk(response, t("banUserFailedDescription"));
        },
        onSuccess: (_data, variables) => {
            void notify.success({
                title: t("banUserSucceeded"),
                content: t("banUserSucceededDescription", { user: variables.userName }),
                duration: 3000
            });
        },
        onError: (error) => {
            void notify.error({
                title: t("banUserFailed"),
                content: error.message,
                duration: 4000
            });
        },
        onSettled: () => {
            setPendingAction(undefined);
        }
    });

    const acceptMutation = useMutation({
        mutationFn: async () => {
            const response = await acceptContributionAsync(await getAuthTokenAsync(), resourceId, {
                translatedName: translatedName.trim(),
                link: link.trim(),
                tags: parseContributionTags(tags)
            });
            assertOk(response, t("acceptContributionFailedDescription"));
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: queryKeys.admin.contributions.list() });
            void notify.success({
                title: t("acceptContributionSucceeded"),
                content: t("acceptContributionSucceededDescription"),
                duration: 3000
            });
            navigate("/admin/contributions");
        },
        onError: (error) => {
            void notify.error({
                title: t("acceptContributionFailed"),
                content: error.message,
                duration: 4000
            });
        },
        onSettled: () => {
            setPendingAction(undefined);
        }
    });

    const isMutating = deleteMutation.isPending || banMutation.isPending || acceptMutation.isPending;

    const handleAdopt = useCallback((type: ContributionType, adoptedValue: string) => {
        if (type === "translation") {
            setTranslatedName(adoptedValue);
            setValidationErrors((errors) => ({ ...errors, translatedName: undefined }));
        } else if (type === "link") {
            setLink(adoptedValue);
            setValidationErrors((errors) => ({ ...errors, link: undefined }));
        } else {
            setTags((currentTags) => mergeContributionTag(currentTags, adoptedValue));
            setValidationErrors((errors) => ({ ...errors, tags: undefined }));
        }
    }, []);

    const handleConfirmAction = useCallback(() => {
        if (!pendingAction || isMutating) return;
        if (pendingAction.kind === "delete") {
            deleteMutation.mutate({
                contributionType: pendingAction.contributionType,
                contributionId: pendingAction.contributionId
            });
            return;
        }
        if (pendingAction.kind === "ban") {
            banMutation.mutate({ userId: pendingAction.userId, userName: pendingAction.userName });
            return;
        }
        acceptMutation.mutate();
    }, [acceptMutation, banMutation, deleteMutation, isMutating, pendingAction]);

    const handleSubmitAcceptForm = useCallback(() => {
        const errors = validateContributionAcceptForm({ translatedName, link, tags }, t);
        setValidationErrors(errors);
        if (Object.keys(errors).length === 0) {
            setPendingAction({ kind: "accept" });
        }
    }, [link, t, tags, translatedName]);

    if (detailQuery.error) {
        return (
            <Space direction="vertical" size="large" className={tableStyles.page}>
                <Button icon={<RollbackIcon />} variant="outline" onClick={() => navigate("/admin/contributions")}>
                    {t("backToContributionList")}
                </Button>
                <Alert
                    theme="error"
                    title={t("contributionDetailLoadFailed")}
                    message={detailQuery.error.message}
                    operation={<Button onClick={() => void detailQuery.refetch()}>{t("retry")}</Button>}
                />
            </Space>
        );
    }

    if (!detailQuery.data) {
        return (
            <Space direction="vertical" size="large" className={tableStyles.page}>
                <div className={styles.detailHeader}>
                    <h2 className={styles.detailTitle}>{t("contributionDetail")}</h2>
                    <Button icon={<RollbackIcon />} variant="outline" onClick={() => navigate("/admin/contributions")}>
                        {t("backToContributionList")}
                    </Button>
                </div>
                <div className={styles.loadingPanel} role="status" aria-label={t("contributionDetail")}>
                    <Loading />
                </div>
            </Space>
        );
    }

    const detail = detailQuery.data;

    return (
        <Space direction="vertical" size="large" className={tableStyles.page}>
            <div className={styles.detailHeader}>
                <div>
                    <h2 className={styles.detailTitle}>{detail.originalName || t("contributionDetail")}</h2>
                    <p className={styles.muted}>{detail.translatedName || t("notTranslated")}</p>
                </div>
                <Button icon={<RollbackIcon />} variant="outline" onClick={() => navigate("/admin/contributions")}>
                    {t("backToContributionList")}
                </Button>
            </div>

            <div className={styles.metadata}>
                <div className={styles.metadataItem}>
                    <span>{t("resourceId")}</span>
                    <strong className={styles.ellipsis}>{detail.resourceId}</strong>
                </div>
                <div className={styles.metadataItem}>
                    <span>{t("userRating")}</span>
                    <strong>{detail.rating >= 0 ? detail.rating.toFixed(1) : t("noRating")}</strong>
                </div>
                <div className={styles.metadataItem}>
                    <span>{t("totalSubmissions")}</span>
                    <strong>
                        {detail.translations.length + detail.links.length + detail.tags.length + detail.ratings.length}
                    </strong>
                </div>
            </div>

            <AdminContributionTables detail={detail} onAdopt={handleAdopt} onRequestAction={setPendingAction} />

            <AdminContributionAcceptForm
                translatedName={translatedName}
                link={link}
                tags={tags}
                validationErrors={validationErrors}
                onTranslatedNameChange={setTranslatedName}
                onLinkChange={setLink}
                onTagsChange={setTags}
                onClear={() => {
                    setTranslatedName("");
                    setLink("");
                    setTags("");
                    setValidationErrors({});
                }}
                onSubmit={handleSubmitAcceptForm}
            />

            <AdminContributionActionDialog
                pendingAction={pendingAction}
                isMutating={isMutating}
                translatedName={translatedName}
                link={link}
                tags={tags}
                onConfirm={handleConfirmAction}
                onClose={() => setPendingAction(undefined)}
            />
        </Space>
    );
}
