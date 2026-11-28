"use client";
import { useEffect, useState } from "react";

export function useDebouncedValue<T>(value: T, delayMs = 350): T {
    const [debouncedValue, setDebouncedValue] = useState<T>(value);

    useEffect(() => {
        if (delayMs <= 0) return;

        const timeoutId = setTimeout(() => {
            setDebouncedValue(value);
        }, delayMs);

        return () => {
            clearTimeout(timeoutId);
        };
    }, [value, delayMs]);

    return delayMs <= 0 ? value : debouncedValue;
}
