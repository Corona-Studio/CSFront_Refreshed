"use client";
import { useTranslation } from "react-i18next";

import { Button, Card, Input, Textarea } from "@/components/marathon";
import type { ContributionAcceptFormErrors } from "@/features/Admin/contributionLink";

import styles from "./AdminContributions.module.css";

export function AdminContributionAcceptForm({
    translatedName,
    link,
    tags,
    validationErrors,
    onTranslatedNameChange,
    onLinkChange,
    onTagsChange,
    onClear,
    onSubmit
}: {
    translatedName: string;
    link: string;
    tags: string;
    validationErrors: ContributionAcceptFormErrors;
    onTranslatedNameChange: (value: string) => void;
    onLinkChange: (value: string) => void;
    onTagsChange: (value: string) => void;
    onClear: () => void;
    onSubmit: () => void;
}) {
    const { t } = useTranslation();

    return (
        <Card>
            <div className={styles.sectionTitle}>
                <h3>{t("finalResourceInformation")}</h3>
                <p>{t("finalResourceInformationDescription")}</p>
            </div>
            <div className={styles.acceptForm}>
                <div className={styles.acceptGrid}>
                    <label>
                        <span className={styles.fieldLabel}>{t("finalTranslatedName")}</span>
                        <Input
                            value={translatedName}
                            status={validationErrors.translatedName ? "error" : "default"}
                            onChange={onTranslatedNameChange}
                        />
                        {validationErrors.translatedName && (
                            <div className={styles.fieldError}>{validationErrors.translatedName}</div>
                        )}
                    </label>
                    <label>
                        <span className={styles.fieldLabel}>{t("finalResourceLink")}</span>
                        <Input
                            value={link}
                            status={validationErrors.link ? "error" : "default"}
                            onChange={onLinkChange}
                        />
                        {validationErrors.link && <div className={styles.fieldError}>{validationErrors.link}</div>}
                    </label>
                    <label className={styles.fieldFull}>
                        <span className={styles.fieldLabel}>{t("finalResourceTags")}</span>
                        <Textarea
                            value={tags}
                            status={validationErrors.tags ? "error" : "default"}
                            placeholder={t("resourceTagsPlaceholder")}
                            autosize={{ minRows: 2, maxRows: 5 }}
                            onChange={onTagsChange}
                        />
                        {validationErrors.tags && <div className={styles.fieldError}>{validationErrors.tags}</div>}
                    </label>
                </div>
                <div className={styles.submitRow}>
                    <Button variant="outline" onClick={onClear}>
                        {t("clear")}
                    </Button>
                    <Button theme="primary" onClick={onSubmit}>
                        {t("acceptAsOfficialResource")}
                    </Button>
                </div>
            </div>
        </Card>
    );
}
