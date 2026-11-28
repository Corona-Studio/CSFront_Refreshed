"use client";
import { useEffect, useState } from "react";

/**
 * Returns the current epoch timestamp in milliseconds, updated on a client-side interval.
 * Starts at `0` during SSR and initial hydration to avoid hydration mismatches, then
 * populates immediately after mount when `enabled` is true.
 */
export function useTick(intervalMs: number, enabled = true): number {
    const [now, setNow] = useState(0);

    useEffect(() => {
        if (!enabled || intervalMs <= 0) return;

        const initialTimeout = setTimeout(() => {
            setNow(Date.now());
        }, 0);
        const intervalId = setInterval(() => {
            setNow(Date.now());
        }, intervalMs);

        return () => {
            clearTimeout(initialTimeout);
            clearInterval(intervalId);
        };
    }, [intervalMs, enabled]);

    return now;
}
