import { isAuthError } from "@supabase/supabase-js";

import { supabase } from "@/lib/supabase";

// The error codes Supabase answers with when a code was requested too soon after the last one.
const RATE_LIMIT_CODES = ["over_email_send_rate_limit", "over_request_rate_limit"];

// Supabase returns its error instead of throwing it, and a mutation only sees an error that is
// thrown.

/** Emails a one-time code to `email`. With `createUser` off, an email with no auth user is refused
 * with `otp_disabled` and no email goes out. */
export async function sendCode(email: string, { createUser }: { createUser: boolean }) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: createUser },
  });

  if (error) {
    throw error;
  }
}

/** Signs in with the code sent to `email`, and returns the signed-in user's id. */
export async function verifyCode(email: string, code: string): Promise<string> {
  const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });

  if (error) {
    throw error;
  }

  if (!data.user) {
    throw new Error("verified code returned no user");
  }

  return data.user.id;
}

/** Whether `sendCode` with `createUser` off was refused because the email has no auth user. */
export function isNoAccount(error: Error) {
  return isAuthError(error) && error.code === "otp_disabled";
}

/** What to tell someone whose code request failed: how long to wait when it was rate limited, or
 * null for any other failure. */
export function rateLimitMessage(error: Error): string | null {
  if (!isAuthError(error) || !RATE_LIMIT_CODES.includes(error.code ?? "")) {
    return null;
  }

  // Supabase says "you can only request this after 42 seconds". Read only the number from it, since
  // the rest of its wording is not ours to show.
  const seconds = /after (\d+) seconds?/.exec(error.message)?.[1];

  if (seconds === undefined) {
    return "Wait a minute before asking for a new code.";
  }

  return `Wait ${seconds} seconds before asking for a new code.`;
}
