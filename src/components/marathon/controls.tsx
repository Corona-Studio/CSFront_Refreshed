"use client";
import { Loader2, X } from "lucide-react";
import type { CSSProperties, ComponentProps, ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Badge as ShadcnBadge } from "@/components/ui/badge";
import { Button as ShadcnButton } from "@/components/ui/button";
import { Checkbox as ShadcnCheckbox } from "@/components/ui/checkbox";
import {
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    Dialog as DialogRoot,
    DialogTitle
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Input as ShadcnInput } from "@/components/ui/input";
import { SelectContent, SelectItem, Select as SelectRoot, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea as ShadcnTextarea } from "@/components/ui/textarea";
import { TooltipContent, Tooltip as TooltipRoot, TooltipTrigger } from "@/components/ui/tooltip";
import "@/i18n";
import { cn } from "@/lib/utils";

type Theme = "default" | "primary" | "danger" | "success" | "warning" | "error" | "info";
export interface ButtonProps extends Omit<ComponentProps<"button">, "size"> {
    theme?: Theme;
    variant?: "base" | "outline" | "text" | "dashed";
    size?: "small" | "medium" | "large";
    shape?: "square" | "round";
    icon?: ReactNode;
    loading?: boolean;
    block?: boolean;
    href?: string;
    target?: string;
}
export function Button({
    theme = "primary",
    variant = "base",
    size = "medium",
    shape,
    icon,
    loading,
    block,
    href,
    target,
    children,
    className,
    disabled,
    ...props
}: ButtonProps) {
    const styles = cn(
        "rounded-none font-semibold tracking-wide uppercase",
        block && "w-full",
        shape === "square" && "px-3",
        className
    );
    const tone =
        variant === "text"
            ? "ghost"
            : variant === "outline" || variant === "dashed"
              ? "outline"
              : theme === "danger"
                ? "destructive"
                : theme === "default"
                  ? "secondary"
                  : "default";
    const content = (
        <>
            {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
            {children}
        </>
    );
    if (href)
        return (
            <ShadcnButton
                asChild
                variant={tone}
                size={size === "large" ? "lg" : size === "small" ? "sm" : "default"}
                className={styles}>
                <a href={href} target={target} rel={target === "_blank" ? "noopener noreferrer" : undefined}>
                    {content}
                </a>
            </ShadcnButton>
        );
    return (
        <ShadcnButton
            {...props}
            type={props.type ?? "button"}
            variant={tone}
            size={size === "large" ? "lg" : size === "small" ? "sm" : "default"}
            className={styles}
            disabled={disabled || loading}
            aria-busy={loading || undefined}>
            {content}
        </ShadcnButton>
    );
}
export interface InputProps extends Omit<ComponentProps<"input">, "onChange" | "size" | "value"> {
    value?: string | number | null;
    onChange?: (value: string) => void;
    prefixIcon?: ReactNode;
    suffix?: ReactNode;
    clearable?: boolean;
    maxlength?: number;
    // Legacy TDesign compatibility prop; slated for Stage 2C removal.
    size?: "small" | "medium" | "large";
    status?: string;
    tips?: ReactNode;
}
export function Input({
    value,
    onChange,
    prefixIcon,
    suffix,
    clearable,
    maxlength,
    size: _size,
    status,
    tips,
    className,
    ...props
}: InputProps) {
    const { t } = useTranslation();
    return (
        <div className={cn("relative min-w-0", className)}>
            {prefixIcon && (
                <span className="pointer-events-none absolute top-3 left-3 text-muted-foreground [&>svg]:size-4">
                    {prefixIcon}
                </span>
            )}
            <ShadcnInput
                {...props}
                value={value ?? ""}
                maxLength={maxlength ?? props.maxLength}
                onChange={(e) => onChange?.(e.target.value)}
                aria-invalid={status === "error" || props["aria-invalid"]}
                className={cn(
                    "h-11 rounded-none bg-background",
                    prefixIcon && "pl-10",
                    (clearable || suffix) && "pr-10"
                )}
            />
            {clearable && value && !props.disabled && (
                <button
                    type="button"
                    aria-label={t("clear")}
                    className="absolute top-3 right-3"
                    onClick={() => onChange?.("")}>
                    <X className="size-4" />
                </button>
            )}
            {suffix}
            {tips && <p className="mt-1 text-xs text-muted-foreground">{tips}</p>}
        </div>
    );
}
export interface TextareaProps extends Omit<ComponentProps<"textarea">, "onChange" | "value"> {
    value?: string;
    onChange?: (value: string) => void;
    maxlength?: number;
    autosize?: { minRows?: number; maxRows?: number };
    status?: string;
    tips?: ReactNode;
}
export function Textarea({ onChange, maxlength, autosize, status, tips, ...props }: TextareaProps) {
    return (
        <>
            <ShadcnTextarea
                {...props}
                maxLength={maxlength}
                rows={autosize?.minRows ?? 4}
                onChange={(e) => onChange?.(e.target.value)}
                aria-invalid={status === "error"}
            />
            {tips && <p className="text-xs text-destructive">{tips}</p>}
        </>
    );
}
export function Checkbox({
    children,
    checked = false,
    onChange,
    disabled,
    id,
    onBlur,
    ref
}: {
    children?: ReactNode;
    checked?: boolean;
    onChange?: (value: boolean) => void;
    disabled?: boolean;
    id?: string;
    onBlur?: () => void;
    ref?: Ref<HTMLButtonElement>;
}) {
    return (
        <label className="flex items-center gap-3 text-sm">
            <ShadcnCheckbox
                ref={ref}
                onBlur={onBlur}
                id={id}
                disabled={disabled}
                checked={checked}
                onCheckedChange={(value) => onChange?.(value === true)}
            />
            {children}
        </label>
    );
}
export interface DialogProps {
    children?: ReactNode;
    visible?: boolean;
    header?: ReactNode;
    theme?: Theme;
    confirmLoading?: boolean;
    confirmBtn?: string | { content?: ReactNode; theme?: Theme; loading?: boolean; disabled?: boolean };
    cancelBtn?: string | null;
    closeOnOverlayClick?: boolean;
    closeOnEscKeydown?: boolean;
    onConfirm?: () => void | Promise<void>;
    onClose?: () => void;
    onCancel?: () => void;
    width?: number | string;
    footer?: ReactNode;
}
export function Dialog({
    visible,
    header,
    children,
    theme,
    confirmLoading,
    confirmBtn,
    cancelBtn,
    onConfirm,
    onClose,
    onCancel,
    closeOnOverlayClick = true,
    closeOnEscKeydown = true,
    width,
    footer
}: DialogProps) {
    const { t } = useTranslation();
    const confirm = typeof confirmBtn === "object" ? confirmBtn?.content : confirmBtn;
    return (
        <DialogRoot
            open={visible ?? false}
            onOpenChange={(open) => {
                if (!open && !confirmLoading) onClose?.();
            }}>
            <DialogContent
                className="rounded-none border-border bg-card"
                style={width ? { width, maxWidth: "calc(100vw - 32px)" } : undefined}
                onPointerDownOutside={(e) => {
                    if (!closeOnOverlayClick || confirmLoading) e.preventDefault();
                }}
                onEscapeKeyDown={(e) => {
                    if (confirmLoading || !closeOnEscKeydown) e.preventDefault();
                }}>
                <DialogHeader>
                    <p className="m-kicker">CS / CONFIRM ACTION</p>
                    <DialogTitle>{header}</DialogTitle>
                    <DialogDescription className="sr-only">{t("confirm")}</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">{children}</div>
                {footer ?? (
                    <DialogFooter>
                        {cancelBtn !== null && (
                            <Button
                                theme="default"
                                variant="outline"
                                disabled={confirmLoading}
                                onClick={onCancel ?? onClose}>
                                {cancelBtn ?? t("cancel")}
                            </Button>
                        )}
                        <Button
                            theme={theme === "danger" || theme === "warning" ? "danger" : "primary"}
                            loading={confirmLoading || (typeof confirmBtn === "object" && confirmBtn?.loading) || false}
                            disabled={typeof confirmBtn === "object" ? confirmBtn?.disabled : undefined}
                            onClick={() => void onConfirm?.()}>
                            {confirm ?? t("confirm")}
                        </Button>
                    </DialogFooter>
                )}
            </DialogContent>
        </DialogRoot>
    );
}
export interface DropdownOption {
    content?: ReactNode;
    value?: string | number;
    disabled?: boolean;
    prefixIcon?: ReactNode;
    active?: boolean;
}
export function Dropdown({
    children,
    options = [],
    onClick
}: {
    children: ReactNode;
    options?: DropdownOption[];
    onClick?: (option: DropdownOption) => void;
    // Legacy TDesign compatibility props; slated for Stage 2C removal.
    minColumnWidth?: number;
    maxColumnWidth?: number;
    trigger?: string;
    placement?: string;
    direction?: string;
    hideAfterItemClick?: boolean;
}) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-none">
                {options.map((o, index) => (
                    <DropdownMenuItem
                        key={String(o.value ?? index)}
                        disabled={o.disabled}
                        onSelect={() => onClick?.(o)}
                        className={cn(o.active && "bg-accent text-accent-foreground")}>
                        {o.prefixIcon}
                        {o.content}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
export function Select({
    value,
    options,
    onChange,
    disabled,
    className,
    size = "medium",
    ariaLabel,
    placeholder
}: {
    value?: string | number;
    options: { label: ReactNode; value: string | number }[];
    onChange?: (value: string | number) => void;
    disabled?: boolean;
    className?: string;
    size?: string;
    ariaLabel?: string;
    placeholder?: string;
}) {
    const { t } = useTranslation();
    return (
        <SelectRoot
            value={value == null ? "" : String(value)}
            disabled={disabled}
            onValueChange={(selected) => {
                const option = options.find((o) => String(o.value) === selected);
                if (option) onChange?.(option.value);
            }}>
            <SelectTrigger
                aria-label={ariaLabel ?? t("select")}
                size={size === "small" ? "sm" : "default"}
                className={cn(size === "large" && "h-11", className)}>
                <SelectValue placeholder={placeholder ?? t("select")} />
            </SelectTrigger>
            <SelectContent>
                {options.map((o) => (
                    <SelectItem key={o.value} value={String(o.value)}>
                        {o.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </SelectRoot>
    );
}
export function Tooltip({
    children,
    content
}: {
    children: ReactNode;
    content?: ReactNode;
    // Legacy TDesign compatibility props; slated for Stage 2C removal.
    zIndex?: number;
    attach?: string;
    trigger?: string;
    theme?: string;
    placement?: string;
    overlayClassName?: string;
}) {
    return (
        <TooltipRoot>
            <TooltipTrigger asChild>
                <div>{children}</div>
            </TooltipTrigger>
            <TooltipContent className="max-w-sm rounded-none">{content}</TooltipContent>
        </TooltipRoot>
    );
}
const tagThemeClasses: Record<Theme, string> = {
    default: "",
    primary: "border-primary/60 bg-accent text-primary-ink",
    danger: "border-destructive/50 text-destructive",
    error: "border-destructive/50 text-destructive",
    success: "border-success/50 text-success",
    warning: "border-warning/50 text-warning",
    info: "border-chart-3/50 text-chart-3"
};
export function Tag({
    children,
    theme,
    className
}: {
    children?: ReactNode;
    theme?: Theme;
    className?: string;
    // Legacy TDesign compatibility props; slated for Stage 2C removal.
    variant?: string;
    size?: string;
}) {
    return (
        <ShadcnBadge
            variant="outline"
            data-theme={theme ?? "default"}
            className={cn("rounded-none font-mono", theme ? tagThemeClasses[theme] : "", className)}>
            {children}
        </ShadcnBadge>
    );
}
function resolveBadgeTheme(theme?: Theme, color?: string): Theme | undefined {
    if (theme) return theme;
    if (!color) return undefined;
    const normalized = color.trim().toLowerCase();
    if (normalized === "green" || normalized === "success") return "success";
    if (normalized === "yellow" || normalized === "amber" || normalized === "warning") return "warning";
    if (normalized === "red" || normalized === "danger" || normalized === "error") return "danger";
    if (normalized === "blue" || normalized === "info") return "info";
    if (normalized === "primary" || normalized === "orange" || normalized === "#ff5721") return "primary";
    return undefined;
}
export function Badge({
    children,
    count,
    theme,
    color
}: {
    children?: ReactNode;
    count?: ReactNode;
    theme?: Theme;
    // Legacy TDesign compatibility props; slated for Stage 2C removal.
    color?: string;
    size?: string;
    offset?: number[];
    shape?: string;
}) {
    return (
        <span className="inline-flex items-center gap-2">
            {children}
            {count != null && <Tag theme={resolveBadgeTheme(theme, color)}>{count}</Tag>}
        </span>
    );
}
export interface Notice {
    title?: ReactNode;
    content?: ReactNode;
    duration?: number;
    // Legacy TDesign compatibility props; slated for Stage 2C removal.
    placement?: string;
    offset?: number[];
    closeBtn?: boolean;
    attach?: () => Document;
}
export const notify = {
    success: async ({ title, content, duration }: Notice) => {
        toast.success(title, { description: content, duration });
    },
    error: async ({ title, content, duration }: Notice) => {
        toast.error(title, { description: content, duration });
    },
    info: async ({ title, content, duration }: Notice) => {
        toast.info(title, { description: content, duration });
    },
    warning: async ({ title, content, duration }: Notice) => {
        toast.warning(title, { description: content, duration });
    }
};
export type { CSSProperties, ReactNode };
