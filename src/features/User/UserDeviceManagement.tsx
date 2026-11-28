"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Monitor, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Alert, Button, Dialog, Empty, Loading, notify } from "@/components/marathon";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import { useClipboardCopy } from "@/hooks/useClipboardCopy";
import { assertOk, assertResponse } from "@/requests/ApiConstants";
import { type UserDeviceInfo, getUserAllDevicesAsync, removeDeviceAsync } from "@/requests/LxUserRequests";
import { queryKeys } from "@/requests/queryKeys";

import styles from "./UserDeviceManagement.module.css";

export default function UserDeviceManagement() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const [selectedDevice, setSelectedDevice] = useState<UserDeviceInfo | null>(null);

    const { copy } = useClipboardCopy({
        onError: async () => {
            await notify.error({
                title: t("deviceCopyFailed"),
                content: t("deviceCopyFailedDescription")
            });
        }
    });

    const devices = useQuery({
        queryKey: queryKeys.user.devices(),
        queryFn: async ({ signal }) => {
            const authToken = await getAuthTokenAsync();
            const response = await getUserAllDevicesAsync(authToken, { signal });
            if (!response.status) throw new Error(t("backendServerError"));
            if (response.status === 404) throw new Error(t("userDeviceFetchFailedDescription"));
            return assertResponse(response, t("backendServerError"));
        }
    });

    const removeDeviceMutation = useMutation({
        mutationFn: async (device: UserDeviceInfo) => {
            const authToken = await getAuthTokenAsync();
            if (!authToken) return null;

            const response = await removeDeviceAsync(device, authToken);
            if (!response.status) throw new Error(t("backendServerError"));
            if (response.status === 404) throw new Error(t("deviceRemoveFailedDescription"));
            assertOk(response, t("backendServerError"));
            return device;
        },
        onSuccess: async (removed) => {
            if (!removed) return;
            await notify.success({
                title: t("deviceRemoved"),
                content: `${t("deviceRemoved")} - ${removed.computerName}`,
                duration: 3000
            });
            setSelectedDevice(null);
            await queryClient.invalidateQueries({ queryKey: queryKeys.user.devices() });
        },
        onError: async (error) => {
            await notify.error({
                title: t("deviceRemoveFailed"),
                content: error.message,
                duration: 3000
            });
        }
    });

    async function copyValueAsync(value: string, label: string) {
        if (await copy(value)) {
            await notify.success({ title: t("copied"), content: label });
        }
    }

    const isRemoving = removeDeviceMutation.isPending;

    return (
        <section className={styles.page} aria-label={t("deviceManage")}>
            <div className={styles.toolbar}>
                <div>
                    <div className={styles.summary}>
                        <h2>{t("registeredDevices")}</h2>
                        {devices.data && <span className={styles.count}>{devices.data.length}</span>}
                    </div>
                    <p className={styles.description}>{t("deviceManageDescription")}</p>
                </div>
                <Button
                    theme="default"
                    variant="outline"
                    icon={<RefreshCw />}
                    loading={devices.isFetching}
                    disabled={isRemoving}
                    onClick={() => void devices.refetch()}>
                    {t("refreshDevices")}
                </Button>
            </div>
            {devices.error && (
                <Alert
                    theme="error"
                    message={devices.error.message}
                    operation={
                        <Button variant="outline" onClick={() => void devices.refetch()}>
                            {t("retry")}
                        </Button>
                    }
                />
            )}
            {devices.isPending ? (
                <div className={styles.state}>
                    <Loading />
                </div>
            ) : devices.data && devices.data.length > 0 ? (
                <div className={styles.grid}>
                    {devices.data.map((device) => (
                        <article key={device.id} className={styles.card}>
                            <header className={styles.cardHeader}>
                                <span className={styles.deviceIcon}>
                                    <Monitor aria-hidden="true" />
                                </span>
                                <div className={styles.deviceHeading}>
                                    <p className={styles.eyebrow}>{t("registeredDevice")}</p>
                                    <h3>{device.computerName}</h3>
                                </div>
                            </header>
                            <dl className={styles.details}>
                                {[
                                    [t("deviceId"), device.id],
                                    [t("serialNumber"), device.mac]
                                ].map(([label, value]) => (
                                    <div key={label} className={styles.field}>
                                        <dt>{label}</dt>
                                        <dd>
                                            <code>{value}</code>
                                            <Button
                                                theme="default"
                                                variant="text"
                                                shape="square"
                                                className={styles.copyButton}
                                                icon={<Copy />}
                                                aria-label={`${t("copy")} ${label}: ${device.computerName}`}
                                                title={`${t("copy")} ${label}`}
                                                onClick={() => void copyValueAsync(value, label)}
                                            />
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            <footer className={styles.cardFooter}>
                                <Button
                                    variant="text"
                                    size="small"
                                    className={styles.removeButton}
                                    disabled={isRemoving}
                                    icon={<Trash2 />}
                                    aria-label={`${t("removeDevice")}: ${device.computerName}`}
                                    onClick={() => setSelectedDevice(device)}>
                                    {t("removeDevice")}
                                </Button>
                            </footer>
                        </article>
                    ))}
                </div>
            ) : !devices.isError ? (
                <div className={styles.state}>
                    <Empty description={t("noRegisteredDevices")} />
                </div>
            ) : null}
            <Dialog
                visible={selectedDevice !== null}
                header={t("confirmRemoveDevice")}
                theme="danger"
                confirmBtn={t("removeDevice")}
                confirmLoading={isRemoving}
                onClose={() => setSelectedDevice(null)}
                onConfirm={() => {
                    if (selectedDevice && !isRemoving) {
                        removeDeviceMutation.mutate(selectedDevice);
                    }
                }}>
                <p className={styles.confirmName}>{selectedDevice?.computerName}</p>
                <p>{t("confirmRemoveDeviceDescription")}</p>
            </Dialog>
        </section>
    );
}
