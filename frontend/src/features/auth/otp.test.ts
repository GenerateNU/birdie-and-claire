import { AuthApiError } from "@supabase/supabase-js";
import { describe, expect, mock, test } from "bun:test";

// otp.ts imports the Supabase client, which throws without VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
// These tests only read error codes, so the client is replaced before otp.ts loads.
mock.module("@/lib/supabase", () => ({ supabase: {} }));

const { isNoAccount, rateLimitMessage } = await import("@/features/auth/otp");

describe("rateLimitMessage", () => {
  test("says how long Supabase asks to wait", () => {
    const error = new AuthApiError(
      "For security purposes, you can only request this after 42 seconds.",
      429,
      "over_email_send_rate_limit",
    );

    expect(rateLimitMessage(error)).toBe("Wait 42 seconds before asking for a new code.");
  });

  test("falls back to a minute when Supabase gives no number", () => {
    const error = new AuthApiError("Email rate limit exceeded", 429, "over_request_rate_limit");

    expect(rateLimitMessage(error)).toBe("Wait a minute before asking for a new code.");
  });

  test("is null for any other failure", () => {
    expect(rateLimitMessage(new AuthApiError("boom", 500, "unexpected_failure"))).toBeNull();
    expect(rateLimitMessage(new Error("after 42 seconds"))).toBeNull();
  });
});

describe("isNoAccount", () => {
  test("is true only for Supabase refusing to create a user", () => {
    expect(isNoAccount(new AuthApiError("Signups not allowed for otp", 422, "otp_disabled"))).toBe(
      true,
    );
    expect(
      isNoAccount(new AuthApiError("Email rate limit exceeded", 429, "over_email_send_rate_limit")),
    ).toBe(false);
  });
});
