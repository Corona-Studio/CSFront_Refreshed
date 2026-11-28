"use client";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

const TURNSTILE_SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export interface TurnstileRenderOptions {
    sitekey: string;
    action: string;
    size?: "normal" | "compact" | "flexible";
    callback?: (token: string) => void;
    "expired-callback"?: () => void;
    "error-callback"?: () => void;
}

export interface TurnstileApi {
    render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
    reset: (widgetId: string) => void;
    remove: (widgetId: string) => void;
}

declare global {
    interface Window {
        turnstile?: TurnstileApi;
    }
}

export interface UseTurnstileOptions {
    action: string;
    siteKey?: string;
}

export interface UseTurnstileResult {
    containerRef: RefObject<HTMLDivElement | null>;
    token: string;
    isConfigured: boolean;
    loadFailed: boolean;
    reset: () => void;
}

export function useTurnstile({
    action,
    siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
}: UseTurnstileOptions): UseTurnstileResult {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const widgetIdRef = useRef<string | null>(null);
    const [token, setToken] = useState("");
    const [loadFailed, setLoadFailed] = useState(false);

    const isConfigured = Boolean(siteKey);

    useEffect(() => {
        const container = containerRef.current;
        if (!siteKey || !container) return;

        let disposed = false;

        const renderWidget = () => {
            if (disposed || !window.turnstile) return;
            widgetIdRef.current = window.turnstile.render(container, {
                sitekey: siteKey,
                action,
                size: "flexible",
                callback: (nextToken: string) => setToken(nextToken),
                "expired-callback": () => setToken(""),
                "error-callback": () => setToken("")
            });
        };

        let injectedScript: HTMLScriptElement | null = null;
        if (window.turnstile) {
            renderWidget();
        } else {
            const script = document.createElement("script");
            script.src = TURNSTILE_SCRIPT_SRC;
            script.async = true;
            script.onload = renderWidget;
            script.onerror = () => {
                if (!disposed) setLoadFailed(true);
            };
            document.head.appendChild(script);
            injectedScript = script;
        }

        return () => {
            disposed = true;
            injectedScript?.remove();
            if (widgetIdRef.current && window.turnstile) {
                window.turnstile.remove(widgetIdRef.current);
            }
            widgetIdRef.current = null;
        };
    }, [action, siteKey]);

    const reset = useCallback(() => {
        setToken("");
        if (widgetIdRef.current && window.turnstile) {
            window.turnstile.reset(widgetIdRef.current);
        }
    }, []);

    return { containerRef, token, isConfigured, loadFailed, reset };
}
