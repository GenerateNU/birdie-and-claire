import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { createCurrentUserMutation } from "@/api/generated/@tanstack/react-query.gen";
import type { CreateUserInputBody } from "@/api/generated/types.gen";
import { useToast } from "@/design-system";
import { isNoAccount, rateLimitMessage, sendCode } from "@/features/auth/otp";
import { takeReturnPath } from "@/features/auth/return-path";

type Step = "login-email" | "signup" | "verify" | "verified";

type AuthPath = "login" | "signup";

const VERIFIED_REDIRECT_MS = 2000;

/** The login and sign-up flow: which step is showing, the name and email it was given, and what
 * happens after each step. */
export function useAuthFlow(initialPath: AuthPath) {
  const toast = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>(initialPath === "login" ? "login-email" : "signup");
  const [path, setPath] = useState<AuthPath>(initialPath);

  const [name, setName] = useState<Required<CreateUserInputBody>>({
    first_name: "",
    last_name: "",
  });

  const [email, setEmail] = useState("");
  // Set when a login email turned out to have no account, so sign-up can say why it appeared.
  const [noAccountNotice, setNoAccountNotice] = useState(false);
  // Taken once on reaching the verified step, since takeReturnPath clears what it returns.
  const verifiedDestination = useRef<string | null>(null);

  function showSendError(error: Error) {
    toast.show({
      message: rateLimitMessage(error) ?? "Couldn't send the code. Try again.",
      variant: "error",
    });
  }

  const loginCodeMutation = useMutation({
    mutationFn: (nextEmail: string) => sendCode(nextEmail, { createUser: false }),
    onSuccess: () => setStep("verify"),
    onError: (error) => {
      if (!isNoAccount(error)) {
        showSendError(error);

        return;
      }

      choosePath("signup");
      setNoAccountNotice(true);
    },
  });

  // Asks without creating a user first, so an email that already has one hears so before the code
  // screen instead of after it.
  const signupCodeMutation = useMutation({
    mutationFn: async (nextEmail: string) => {
      try {
        await sendCode(nextEmail, { createUser: false });

        return { existingAccount: true };
      } catch (error) {
        if (!(error instanceof Error) || !isNoAccount(error)) {
          throw error;
        }
      }

      await sendCode(nextEmail, { createUser: true });

      return { existingAccount: false };
    },
    onSuccess: ({ existingAccount }) => {
      if (existingAccount) {
        toast.show({
          message: "We sent you a code. If you already have an account, it logs you in.",
        });
      }

      setStep("verify");
    },
    onError: showSendError,
  });

  // Also runs when sign-up found an existing auth user, since that user may never have finished
  // sign-up. A 409 means they did, and the toast before the code already told them.
  const createAccountMutation = useMutation({
    ...createCurrentUserMutation(),
    onSuccess: () => setStep("verified"),
    onError: async (error) => {
      if (error.status === 409) {
        setStep("verified");

        return;
      }

      toast.show({
        message: "Couldn't create your account. Enter your name again.",
        variant: "error",
      });
      // A router navigation, not a page load, so the toast stays on screen.
      await navigate({ to: "/create-account" });
    },
  });

  useEffect(() => {
    if (step !== "verified") {
      return;
    }

    // /onboarding's guard sends a user who already finished it on to /.
    verifiedDestination.current =
      path === "signup" ? "/onboarding" : (takeReturnPath() ?? "/onboarding");

    const timer = setTimeout(leaveVerified, VERIFIED_REDIRECT_MS);

    return () => clearTimeout(timer);
  }, [path, step]);

  function leaveVerified() {
    window.location.assign(verifiedDestination.current ?? "/onboarding");
  }

  function choosePath(nextPath: AuthPath) {
    setNoAccountNotice(false);
    setPath(nextPath);
    setStep(nextPath === "login" ? "login-email" : "signup");
  }

  function sendLoginCode(nextEmail: string) {
    setEmail(nextEmail);
    loginCodeMutation.mutate(nextEmail);
  }

  function sendSignupCode(nextName: Required<CreateUserInputBody>, nextEmail: string) {
    setName(nextName);
    setEmail(nextEmail);
    signupCodeMutation.mutate(nextEmail);
  }

  function changeEmail() {
    setStep(path === "login" ? "login-email" : "signup");
  }

  // Runs after the code is verified, so the account request carries the new session.
  function finishVerification() {
    if (path === "signup") {
      createAccountMutation.mutate({ body: name });

      return;
    }

    setStep("verified");
  }

  return {
    step,
    name,
    email,
    noAccountNotice,
    sendingCode: loginCodeMutation.isPending || signupCodeMutation.isPending,
    choosePath,
    sendLoginCode,
    sendSignupCode,
    changeEmail,
    finishVerification,
    leaveVerified,
  };
}
