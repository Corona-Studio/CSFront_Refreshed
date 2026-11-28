export type ContributionValidationMessageKey =
    | "translatedNameRequired"
    | "resourceLinkRequired"
    | "resourceLinkInvalid"
    | "resourceTagsRequired";

export interface ContributionAcceptFormValues {
    translatedName: string;
    link: string;
    tags: string;
}

export interface ContributionAcceptFormErrors {
    translatedName?: string;
    link?: string;
    tags?: string;
}

/**
 * Validates and normalizes an untrusted user-contributed URL, allowing ONLY
 * `http:` and `https:` URLs to be rendered as clickable links.
 */
export function getSafeHttpUrl(rawUrl?: string | null): string | null {
    const trimmed = rawUrl?.trim();
    if (!trimmed) return null;

    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return null;
        }
        return parsed.href;
    } catch {
        return null;
    }
}

export function parseContributionTags(rawTags: string): string[] {
    return [
        ...new Set(
            rawTags
                .split(",")
                .map((tag) => tag.trim())
                .filter(Boolean)
        )
    ];
}

export function mergeContributionTag(currentTags: string, addedTag: string): string {
    return parseContributionTags(`${currentTags},${addedTag}`).join(", ");
}

export function validateContributionAcceptForm(
    values: ContributionAcceptFormValues,
    t: (key: ContributionValidationMessageKey) => string
): ContributionAcceptFormErrors {
    const errors: ContributionAcceptFormErrors = {};

    if (!values.translatedName.trim()) {
        errors.translatedName = t("translatedNameRequired");
    }

    if (!values.link.trim()) {
        errors.link = t("resourceLinkRequired");
    } else if (!getSafeHttpUrl(values.link)) {
        errors.link = t("resourceLinkInvalid");
    }

    if (parseContributionTags(values.tags).length === 0) {
        errors.tags = t("resourceTagsRequired");
    }

    return errors;
}
