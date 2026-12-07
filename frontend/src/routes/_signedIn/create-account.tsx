import { createFileRoute } from "@tanstack/react-router";

import { AccountError, requireAccountStatus } from "@/features/account/account";
import { CreateAccountScreen } from "@/features/account/create-account-screen";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_signedIn/create-account")({
  head: () => ({ meta: [{ title: pageTitle("Create your account") }] }),
  beforeLoad: ({ context }) => requireAccountStatus(context, ["none"]),
  errorComponent: AccountError,
  component: CreateAccountScreen,
});
