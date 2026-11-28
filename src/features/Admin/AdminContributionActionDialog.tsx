"use client";
import { useTranslation } from "react-i18next";

import { Dialog, Space, Tag } from "@/components/marathon";

export type ContributionType = "translation" | "link" | "tag";

export type PendingContributionAction =
    | { kind: "delete"; contributionType: ContributionType; contributionId: string }
    | { kind: "ban"; userId: string; userName: string }
    | { kind: "accept" };

export function AdminContributionActionDialog({
    pendingAction,
    isMutating,
    translatedName,
    link,
    tags,
    onConfirm,
    onClose
}: {
    pendingAction?: PendingContributionAction;
    isMutating: boolean;
    translatedName: string;
    link: string;
    tags: string;
    onConfirm: () => void;
    onClose: () => void;
}) {
    const { t } = useTranslation();

    const dialogCopy = (() => {
        if (!pendingAction) return { title: "", body: "", theme: "warning" as const };
        if (pendingAction.kind === "delete") {
            return {
                title: t("confirmDeleteContribution"),
                body: t("confirmDeleteContributionDescription", { id: pendingAction.contributionId }),
                theme: "danger" as const
            };
        }
        if (pendingAction.kind === "ban") {
            return {
                title: t("confirmBanUser"),
                body: t("confirmBanUserDescription", { user: pendingAction.userName || pendingAction.userId }),
                theme: "danger" as const
            };
        }
        return {
            title: t("confirmAcceptContribution"),
            body: t("confirmAcceptContributionDescription"),
            theme: "warning" as const
        };
    })();

    return (
        <Dialog
            visible={!!pendingAction}
            header={dialogCopy.title}
            theme={dialogCopy.theme}
            confirmLoading={isMutating}
            closeOnOverlayClick={!isMutating}
            closeOnEscKeydown={!isMutating}
            onConfirm={onConfirm}
            onClose={() => {
                if (!isMutating) onClose();
            }}>
            <p>{dialogCopy.body}</p>
            {pendingAction?.kind === "accept" && (
                <Space>
                    <Tag>{translatedName}</Tag>
                    <Tag>{link}</Tag>
                    <Tag>{tags}</Tag>
                </Space>
            )}
        </Dialog>
    );
}
