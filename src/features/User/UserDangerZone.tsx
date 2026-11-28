"use client";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Alert, Button, Dialog } from "@/components/marathon";

export interface UserDangerZoneProps {
    isDeleting: boolean;
    onConfirmDelete: () => Promise<void>;
}

export default function UserDangerZone({ isDeleting, onConfirmDelete }: UserDangerZoneProps) {
    const { t } = useTranslation();
    const [isDialogVisible, setIsDialogVisible] = useState(false);

    async function handleConfirm() {
        try {
            await onConfirmDelete();
        } finally {
            setIsDialogVisible(false);
        }
    }

    return (
        <div className="rounded-none border-2 border-dashed border-red-500 px-4 py-4">
            <Alert theme="error" title={t("revokeCsAccountTitle")} message={t("revokeCsAccountMessage")} />

            <div className="flex w-full place-content-end">
                <div className="mt-4">
                    <Button theme="danger" variant="base" onClick={() => setIsDialogVisible(true)} loading={isDeleting}>
                        {t("logoutAndDelete")}
                    </Button>
                </div>
            </div>

            <Dialog
                theme="warning"
                header={t("confirmDelete")}
                confirmBtn={t("confirm")}
                cancelBtn={t("cancel")}
                visible={isDialogVisible}
                confirmLoading={isDeleting}
                onConfirm={handleConfirm}
                onClose={() => setIsDialogVisible(false)}>
                <p>{t("revokeCsAccountMessage")}</p>
            </Dialog>
        </div>
    );
}
