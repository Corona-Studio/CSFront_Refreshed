"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Coins as MoneyIcon, ShieldCheck as SecuredIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Alert, Card, Col, Divider, Loading, type ReactNode, Row, notify } from "@/components/marathon";
import { checkIsPaidImpl } from "@/helpers/PaymentHelper";
import { clearSessionAsync, getAccountEmailAsync } from "@/helpers/SessionHelper";
import { StoredAuthUserId, StoredAuthUserName, getAuthTokenAsync, getStorageItemAsync } from "@/helpers/StorageHelper";
import { useNavigate } from "@/lib/navigation";
import { assertOk, assertResponse, lxBackendUrl } from "@/requests/ApiConstants";
import { getUserCurrentChannelAsync, revokeUserAccountAsync } from "@/requests/LxUserRequests";
import { queryKeys } from "@/requests/queryKeys";

import UserDangerZone from "./UserDangerZone";
import UserNotifications from "./UserNotifications";
import UserProfileHeader from "./UserProfileHeader";

interface StoredProfile {
    userName: string | null;
    userEmail: string | null;
    userAvatarUrl: string | null;
}

interface TipModel {
    id: string;
    icon: ReactNode;
    theme?: "success" | "info" | "warning" | "error";
    title: string;
    description: string;
}

export default function UserHome() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const [profile, setProfile] = useState<StoredProfile | null>(null);

    useEffect(() => {
        let cancelled = false;

        async function loadStoredProfileAsync() {
            const [storedUserName, storedUserEmail, storedUserId] = await Promise.all([
                getStorageItemAsync(StoredAuthUserName),
                getAccountEmailAsync(),
                getStorageItemAsync(StoredAuthUserId)
            ]);
            if (cancelled) return;

            setProfile({
                userName: storedUserName,
                userEmail: storedUserEmail,
                userAvatarUrl: storedUserId
                    ? `${lxBackendUrl}/Avatar/${encodeURIComponent(storedUserId)}?v=${Date.now()}`
                    : null
            });
        }

        loadStoredProfileAsync().catch(() => {
            if (!cancelled) {
                setProfile({ userName: null, userEmail: null, userAvatarUrl: null });
            }
        });

        return () => {
            cancelled = true;
        };
    }, []);

    const channelQuery = useQuery({
        queryKey: queryKeys.user.channelInfo(),
        queryFn: async ({ signal }) => {
            const authToken = await getAuthTokenAsync();
            const response = await getUserCurrentChannelAsync(authToken, { signal });
            if (!response.status) throw new Error(t("backendServerError"));
            if (response.status === 404) throw new Error(t("userInfoFetchFailedDescription"));
            return assertResponse(response, t("backendServerError"));
        }
    });

    const isPaid = useQuery({
        queryKey: queryKeys.user.isPaid(),
        queryFn: ({ signal }) => checkIsPaidImpl({ signal })
    });

    const channelError = channelQuery.error;
    useEffect(() => {
        if (!channelError) return;
        void notify.error({
            title: t("userInfoFetchFailed"),
            content: channelError.message,
            duration: 3000
        });
    }, [channelError, t]);

    const logoutMutation = useMutation({
        mutationFn: async () => {
            await clearSessionAsync();
            queryClient.clear();
        },
        onSuccess: async () => {
            await notify.info({
                title: t("loggedOut"),
                content: t("loggedOutDescription"),
                duration: 3000
            });
            navigate("/");
        }
    });

    const deleteAccountMutation = useMutation({
        mutationFn: async () => {
            const authToken = await getAuthTokenAsync();
            if (!authToken) throw new Error(t("deleteAccountFailedDescription1"));

            const revokeResult = await revokeUserAccountAsync(authToken);
            assertOk(revokeResult, t("deleteAccountFailedDescription2"));

            await clearSessionAsync();
            queryClient.clear();
        },
        onSuccess: async () => {
            await notify.success({
                title: t("deleteAccountSucceeded"),
                content: t("deleteAccountSucceededDescription"),
                duration: 3000
            });
            navigate("/");
        },
        onError: async (error) => {
            await notify.error({
                title: t("deleteAccountFailed"),
                content: error.message,
                duration: 3000
            });
        }
    });

    const accountItems = channelQuery.data
        ? [
              { id: "username", title: t("username"), value: profile?.userName },
              { id: "email", title: t("email"), value: profile?.userEmail || t("noEmail") },
              { id: "branch", title: t("userBranch"), value: channelQuery.data.branch },
              {
                  id: "channel",
                  title: t("userChannel"),
                  value: channelQuery.data.channel === 0 ? t("stable") : t("preview")
              }
          ]
        : null;

    const tips: TipModel[] = [
        {
            id: "security",
            icon: <SecuredIcon />,
            theme: "success",
            title: t("userHomeTip1Title"),
            description: t("userHomeTip1Description")
        },
        {
            id: "sponsor",
            icon: <MoneyIcon />,
            theme: "info",
            title: t("userHomeTip2Title"),
            description: t("userHomeTip2Description")
        }
    ];

    async function handleConfirmDeleteAsync() {
        try {
            await deleteAccountMutation.mutateAsync();
        } catch {
            // Error notification is handled in deleteAccountMutation.onError.
        }
    }

    return (
        <div>
            <UserProfileHeader
                userName={profile?.userName}
                userEmail={profile?.userEmail}
                userAvatarUrl={profile ? profile.userAvatarUrl : undefined}
                isPaid={isPaid.data}
                isPaidLoading={isPaid.isLoading}
                isLoggingOut={logoutMutation.isPending}
                onChangeAvatar={() => navigate("/user/avatar")}
                onLogout={() => logoutMutation.mutate()}
            />

            <Divider />

            <Row>
                <Col span={12} md={8}>
                    {channelQuery.isLoading && (
                        <div className="w-full place-items-center p-0 md:p-[24%]">
                            <Loading />
                        </div>
                    )}

                    {!channelQuery.isLoading &&
                        accountItems?.map((item) => (
                            <div key={item.id} className="mb-4">
                                <Card title={item.title} subtitle={item.value} />
                            </div>
                        ))}

                    <Divider />

                    <UserDangerZone
                        isDeleting={deleteAccountMutation.isPending}
                        onConfirmDelete={handleConfirmDeleteAsync}
                    />
                </Col>
                <Col md={4}>
                    <div className="mb-4">
                        <UserNotifications />
                    </div>
                    {tips.map((tip) => (
                        <div key={tip.id} className="mb-4">
                            <Alert
                                close
                                icon={tip.icon}
                                theme={tip.theme}
                                message={
                                    <article>
                                        <p className="text-lg font-bold">{tip.title}</p>
                                        <p>{tip.description}</p>
                                    </article>
                                }
                            />
                        </div>
                    ))}
                </Col>
            </Row>
        </div>
    );
}
