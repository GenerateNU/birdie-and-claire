import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";

import { AuthScreen } from "@/features/auth/auth-screen";
import { CloseView } from "@/design-system";
import { LoginEmailScreen } from "@/features/auth/login-email-screen";
import { forgetReturnPath, rememberReturnPath } from "@/features/auth/return-path";
import { SignupScreen } from "@/features/auth/signup-screen";
import { useAuthFlow } from "@/features/auth/use-auth-flow";
import { VerifiedScreen } from "@/features/auth/verified-screen";
import { VerifyScreen } from "@/features/auth/verify-screen";

export const Route = createFileRoute("/login")({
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

  return (
    <>
      {flow.step === "login-email" && (
        <CloseView label="Close login" home className="fixed left-md top-md" />
      )}
      <AuthScreen step={flow.step} cardWidth={flow.step === "verified" ? "verified" : "form"}>
        <LoginStep flow={flow} />
      </AuthScreen>
    </>
  );
}

type LoginStepProps = {
  flow: ReturnType<typeof useAuthFlow>;
};

function LoginStep({ flow }: LoginStepProps) {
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
