import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/")({
  beforeLoad: () => {
    throw redirect({ to: "/profile/outfits", replace: true });
  },
});
