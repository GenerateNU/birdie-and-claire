import { createFileRoute } from "@tanstack/react-router";

import { SettingsPage } from "@/features/account/settings-page";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/settings/")({
  head: () => ({ meta: [{ title: pageTitle("Your info") }] }),
  component: SettingsRoute,
});

function SettingsRoute() {
  const { email } = Route.useRouteContext();

  return <SettingsPage email={email} />;
}
