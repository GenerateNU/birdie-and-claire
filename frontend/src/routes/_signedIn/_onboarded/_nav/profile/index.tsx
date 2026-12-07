import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/")({
  beforeLoad: () => {
    // Profile has no page of its own; Saved Outfits is where it lands.
    throw redirect({ to: "/profile/outfits", replace: true });
  },
});
