import { createFileRoute } from "@tanstack/react-router";

import { AccountError, requireAccountStatus } from "@/features/account/account";
import { OnboardingFlow } from "@/features/onboarding/onboarding-flow";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_signedIn/onboarding")({
  head: () => ({ meta: [{ title: pageTitle("Get to know you") }] }),
  beforeLoad: ({ context }) => requireAccountStatus(context, ["needs-preferences"]),
  errorComponent: AccountError,
  component: OnboardingFlow,
});
