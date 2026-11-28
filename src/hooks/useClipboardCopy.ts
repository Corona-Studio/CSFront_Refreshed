"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export interface UseClipboardCopyOptions {
    resetDelayMs?: number;
    onSuccess?: (text: string) => void | Promise<void>;
    onError?: (error: Error, text: string) => void | Promise<void>;
}

export interface UseClipboardCopyResult {
    copied: boolean;
    error: Error | null;
    copy: (text: string) => Promise<boolean>;
    reset: () => void;
}

export function useClipboardCopy(options: UseClipboardCopyOptions = {}): UseClipboardCopyResult {
    const { resetDelayMs = 2000, onSuccess, onError } = options;
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState<Error | null>(null);
    const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const callbacksRef = useRef({ onSuccess, onError });

    useEffect(() => {
        callbacksRef.current = { onSuccess, onError };
    }, [onSuccess, onError]);

    const clearResetTimer = useCallback(() => {
        if (resetTimerRef.current !== null) {
            clearTimeout(resetTimerRef.current);
            resetTimerRef.current = null;
        }
    }, []);

    useEffect(() => clearResetTimer, [clearResetTimer]);

    const reset = useCallback(() => {
        clearResetTimer();
        setCopied(false);
        setError(null);
    }, [clearResetTimer]);

    const copy = useCallback(
        async (text: string): Promise<boolean> => {
            clearResetTimer();

            let copyError: Error | null = null;
            try {
                if (typeof navigator === "undefined" || typeof navigator.clipboard?.writeText !== "function") {
                    throw new Error("Clipboard API is not available");
                }
                await navigator.clipboard.writeText(text);
            } catch (caught) {
                copyError = caught instanceof Error ? caught : new Error("Failed to copy to clipboard");
            }

            if (copyError) {
                setCopied(false);
                setError(copyError);
                await callbacksRef.current.onError?.(copyError, text);
                return false;
            }

            setError(null);
            setCopied(true);
            if (resetDelayMs > 0) {
                resetTimerRef.current = setTimeout(() => {
                    resetTimerRef.current = null;
                    setCopied(false);
                }, resetDelayMs);
            }
            await callbacksRef.current.onSuccess?.(text);
            return true;
        },
        [clearResetTimer, resetDelayMs]
    );

    return { copied, error, copy, reset };
}
