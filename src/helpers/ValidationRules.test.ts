import { describe, expect, it } from "vitest";

import { AfdOrderNumberPattern, PasswordPattern, UsernamePattern } from "@/helpers/ValidationRules";

describe("AfdOrderNumberPattern", () => {
    it.each(["0", "123456", "202611280001234567890123456"])("accepts pure numeric order number %s", (value) => {
        expect(AfdOrderNumberPattern.test(value)).toBe(true);
    });

    it.each(["", "abc123", "123abc", "123 456", "123-456", " 123456", "123456 ", "123\n456"])(
        "rejects non-numeric order number %j",
        (value) => {
            expect(AfdOrderNumberPattern.test(value)).toBe(false);
        }
    );
});

describe("UsernamePattern", () => {
    it.each(["abcdef", "User_01-name", "a".repeat(18)])("accepts valid username %s", (value) => {
        expect(UsernamePattern.test(value)).toBe(true);
    });

    it.each(["", "abcde", "a".repeat(19), "user name", "user@name", "用户名1234"])(
        "rejects invalid username %j",
        (value) => {
            expect(UsernamePattern.test(value)).toBe(false);
        }
    );
});

describe("PasswordPattern", () => {
    it.each(["Abcdef1!", "Strong_Pass9", "Zz0#".padEnd(20, "a"), "Aa1-bcde"])("accepts valid password %s", (value) => {
        expect(PasswordPattern.test(value)).toBe(true);
    });

    it.each([
        "",
        "Aa1!567", // 7 chars (too short)
        `${"Aa1!".padEnd(21, "x")}`, // 21 chars (too long)
        "abcdef1!", // missing uppercase
        "ABCDEF1!", // missing lowercase
        "Abcdefg!", // missing digit
        "Abcdef12", // missing special char
        "Abcdef1!\n" // newline
    ])("rejects invalid password %j", (value) => {
        expect(PasswordPattern.test(value)).toBe(false);
    });
});
