import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";

import { ScreenTransition } from "@/design-system";
import { LoginEmailScreen } from "@/features/auth/login-email-screen";
import { forgetReturnPath, rememberReturnPath } from "@/features/auth/return-path";
import { SignupScreen } from "@/features/auth/signup-screen";
import { useAuthFlow } from "@/features/auth/use-auth-flow";
import { VerifiedScreen } from "@/features/auth/verified-screen";
import { VerifyScreen } from "@/features/auth/verify-screen";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: pageTitle("Log in") }] }),
  validateSearch: z.object({
    redirect: z.string().optional(),
    mode: z.literal("signup").optional(),
  }),
  component: Login,
});

function Login() {
  const { redirect, mode } = Route.useSearch();
  const flow = useAuthFlow(mode ?? "login");

  useEffect(() => {
    if (redirect === undefined) {
      // A plain visit must not reuse a return path from an earlier login attempt.
      forgetReturnPath();
    } else {
      rememberReturnPath(redirect);
    }
  }, [redirect]);

  return <ScreenTransition screenKey={flow.step}>{renderStep()}</ScreenTransition>;

  function renderStep() {
    if (flow.step === "verified") {
      return <VerifiedScreen onContinue={flow.leaveVerified} />;
    }

    if (flow.step === "verify") {
      return (
        <VerifyScreen
          email={flow.email}
          onVerified={flow.finishVerification}
          onChangeEmail={flow.changeEmail}
        />
      );
    }

    if (flow.step === "signup") {
      return (
        <SignupScreen
          defaultName={flow.name}
          defaultEmail={flow.email}
          noAccountNotice={flow.noAccountNotice}
          sending={flow.sendingCode}
          onSubmit={flow.sendSignupCode}
          onBack={() => flow.choosePath("login")}
        />
      );
    }

    return (
      <LoginEmailScreen
        defaultEmail={flow.email}
        sending={flow.sendingCode}
        onSubmit={flow.sendLoginCode}
        onSignUp={() => flow.choosePath("signup")}
      />
    );
  }
}
