import { createFileRoute, redirect } from "@tanstack/react-router";

import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_signedIn")({
  beforeLoad: async ({ location }) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      throw redirect({ to: "/login", search: { redirect: location.href }, replace: true });
    }

    // Login is email OTP only, so a session without an email means something upstream broke.
    const email = session.user.email;

    if (!email) {
      throw new Error("signed-in user has no email");
    }

    return { userId: session.user.id, email };
  },
});
