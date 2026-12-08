import { isAuthError } from "@supabase/supabase-js";
import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useForm, useStore } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { Box, Button, Form, Text, TextButton, TextField, useToast } from "@/design-system";
import { AuthHeading, AuthRise } from "@/features/auth/auth-screen";
import { rateLimitMessage, sendCode, verifyCode } from "@/features/auth/otp";

const AUTH_OTP_LENGTH = 8;

// Supabase's default minimum time between codes sent to one address; an earlier resend is refused.
const RESEND_COUNTDOWN_SECONDS = 60;

const WRONG_CODE_MESSAGE = "Incorrect code entered. Please try again.";

// A code with too few digits gets the same message as a wrong one, as design asked.
const codeSchema = z.object({ code: z.string().length(AUTH_OTP_LENGTH, WRONG_CODE_MESSAGE) });

// Supabase answers a wrong code and an expired one the same way.
function isWrongCode(error: Error | null) {
  return isAuthError(error) && error.code === "otp_expired";
}

const MotionBox = motion.create(Box);

function resendErrorMessage(error: Error) {
  return rateLimitMessage(error) ?? "Couldn't send a new code. Try again.";
}

type VerifyScreenProps = {
  email: string;
  onVerified: (userId: string) => void | Promise<void>;
  onChangeEmail: () => void;
};

export function VerifyScreen({ email, onVerified, onChangeEmail }: VerifyScreenProps) {
  const toast = useToast();
  const reducedMotion = useReducedMotion();
  const codeInputRef = useRef<HTMLInputElement>(null);
  // Starts full because this screen only mounts right after a code is sent.
  const [resendSecondsLeft, setResendSecondsLeft] = useState(RESEND_COUNTDOWN_SECONDS);

  const verifyMutation = useMutation({
    mutationFn: (code: string) => verifyCode(email, code),
    onSuccess: onVerified,
  });

  const form = useForm({
    defaultValues: { code: "" },
    validators: { onSubmit: codeSchema },
    onSubmit: ({ value, formApi }) =>
      verifyMutation.mutate(value.code, {
        onError: (error) => {
          if (isWrongCode(error)) {
            formApi.setFieldValue("code", "");

            return;
          }

          toast.show({ message: "Couldn't verify the code. Try again.", variant: "error" });
        },
      }),
  });

  const resendMutation = useMutation({
    // The first code already made the auth user, so this one never has to.
    mutationFn: () => sendCode(email, { createUser: false }),
    onSuccess: () => {
      // The new code replaces the old one, so digits already typed can only fail.
      form.reset();
      verifyMutation.reset();
      setResendSecondsLeft(RESEND_COUNTDOWN_SECONDS);
      toast.show({ message: "New code sent" });
    },
  });

  useEffect(() => {
    if (resendSecondsLeft === 0) {
      return;
    }

    const timer = setTimeout(() => setResendSecondsLeft(resendSecondsLeft - 1), 1000);

    return () => clearTimeout(timer);
  }, [resendSecondsLeft]);

  const codeEmpty = useStore(form.store, (state) => state.values.code === "");

  const wrongCode = isWrongCode(verifyMutation.error);

  // The field is disabled while the code is checked, which drops focus; give it back for a retry.
  useEffect(() => {
    if (wrongCode) {
      codeInputRef.current?.focus();
    }
  }, [wrongCode]);

  // Stays on after the code checks out, while the flow finishes and this screen waits to unmount.
  const verifying = verifyMutation.isPending || verifyMutation.isSuccess;
  const busy = verifying || resendMutation.isPending;

  return (
    <>
      <AuthHeading
        title="We sent a code to your inbox!"
        // Figma draws this subtitle in the primary color, unlike the login screen's.
        subtitle={<span className="text-primary">A code was sent to {email}</span>}
      />
      <Form form={form} className="flex flex-col items-center gap-lg">
        <form.Field name="code">
          {(field) => (
            <AuthRise index={1} className="w-full">
              <TextField
                ref={codeInputRef}
                label="Verification code"
                hideLabel
                placeholder="Enter code"
                inputMode="numeric"
                autoComplete="one-time-code"
                className="w-full"
                value={field.state.value}
                onValueChange={(next) => {
                  field.handleChange(next.replace(/\D/g, "").slice(0, AUTH_OTP_LENGTH));
                  verifyMutation.reset();
                }}
                onBlur={field.handleBlur}
                error={wrongCode ? WRONG_CODE_MESSAGE : field.state.meta.errors.at(0)?.message}
                disabled={busy}
              />
            </AuthRise>
          )}
        </form.Field>
        <AuthRise index={2} className="flex w-full flex-col">
          <Button
            label="Verify Code"
            type="submit"
            className="w-full"
            loading={verifying}
            loadingLabel="Verifying…"
            disabled={busy || codeEmpty}
          />
        </AuthRise>
        <AuthRise index={3}>
          {/* Keyed by whether the wait is over, so the resend link fades in when it replaces the count. */}
          <MotionBox
            key={resendSecondsLeft > 0 ? "waiting" : "ready"}
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.35, ease: "easeOut" } }}
          >
            {resendSecondsLeft > 0 ? (
              <Text variant="caption" className="text-secondary">
                Resend code in {resendSecondsLeft}s
              </Text>
            ) : (
              <TextButton
                label={resendMutation.isPending ? "Sending…" : "Resend code"}
                onClick={() => resendMutation.mutate()}
                disabled={busy}
              />
            )}
          </MotionBox>
        </AuthRise>
        {resendMutation.isError && (
          <Text variant="caption" className="text-error">
            {resendErrorMessage(resendMutation.error)}
          </Text>
        )}
        <AuthRise index={4}>
          <TextButton
            label="Back"
            accessibleLabel="Back to change the email address"
            leadingIcon={ArrowLeftIcon}
            onClick={onChangeEmail}
            disabled={busy}
          />
        </AuthRise>
      </Form>
    </>
  );
}
