import { queryOptions, useMutation, type QueryClient } from "@tanstack/react-query";
import { redirect, useRouter, useRouterState } from "@tanstack/react-router";

import { getCurrentUserOptions } from "@/api/generated/@tanstack/react-query.gen";
import type { CurrentUserResponse, GetCurrentUserError } from "@/api/generated/types.gen";
import { Box, Button, Page, Text } from "@/design-system";
import { supabase } from "@/lib/supabase";

// Shown for a first name error, which is only ever a blank name: the inputs stop at 100
// characters. The schema comes from the spec, which can't carry wording, so zod's own messages read
// like "Invalid string: must match pattern /\S/".
export const FIRST_NAME_ERROR = "Enter your first name.";

/**
 * Where the signed-in user is in sign-up: no row in our users table yet, an account that
 * hasn't finished the onboarding preference steps, or done.
 */
type AccountStatus = "none" | "needs-preferences" | "onboarded";

/** The signed-in user. The account status check and every page that shows the user read this one
 * cache entry, so a page load asks the API once. */
export function currentUserQuery() {
  return queryOptions({
    ...getCurrentUserOptions(),
    // Fetched once per page load. Login, account creation, finishing onboarding, and sign-out all
    // reload the page, and the style preferences page writes the saved user back into the cache.
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

function statusOf(user: CurrentUserResponse): AccountStatus {
  return user.style_preferences === undefined ? "needs-preferences" : "onboarded";
}

export function accountStatusQuery(userId: string) {
  return queryOptions({
    queryKey: ["account-status", userId],
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: ({ client }) =>
      client
        .query(currentUserQuery())
        .then(statusOf, (error: GetCurrentUserError): AccountStatus => {
          // No row in our users table yet.
          if (error.status === 404) {
            return "none";
          }

          throw error;
        }),
  });
}

// The route each status belongs on. Typed against AccountStatus, so a new status won't compile
// until it has a route.
const statusRoutes = {
  none: "/create-account",
  "needs-preferences": "/onboarding",
  onboarded: "/",
} as const satisfies Record<AccountStatus, string>;

/** The signed-in user's status, fetched once per page load. */
export function getAccountStatus(context: {
  queryClient: QueryClient;
  userId: string;
}): Promise<AccountStatus> {
  return context.queryClient.query(accountStatusQuery(context.userId));
}

/** For a route's beforeLoad: sends the user to their status's route unless it is in `allowed`. */
export async function requireAccountStatus(
  context: { queryClient: QueryClient; userId: string },
  allowed: AccountStatus[],
) {
  const status = await getAccountStatus(context);

  if (!allowed.includes(status)) {
    throw redirect({ to: statusRoutes[status], replace: true });
  }
}

// supabase-js clears the local session even when the server revoke fails, so the
// auth listener in main.tsx still redirects to the landing page. The error only means the refresh token
// may not have been revoked server-side.
export async function signOut() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    console.error("sign out failed", error);
  }
}

export function AccountError() {
  const router = useRouter();
  const retrying = useRouterState({ select: (state) => state.isLoading });
  // networkMode "always": offline, the default would pause the sign-out until the network is back.
  const signOutMutation = useMutation({ mutationFn: signOut, networkMode: "always" });

  return (
    <Page>
      <Text variant="heading" className="mb-xs">
        Couldn't load your account
      </Text>
      <Text variant="body" className="mb-md text-error">
        Something went wrong. Try again, or sign out and back in.
      </Text>
      <Box className="flex gap-xs">
        <Button
          label="Try again"
          onClick={() => void router.invalidate()}
          loading={retrying}
          loadingLabel="Retrying…"
        />
        <Button
          label="Sign out"
          variant="secondary"
          onClick={() => signOutMutation.mutate()}
          loading={signOutMutation.isPending}
          loadingLabel="Signing out…"
        />
      </Box>
    </Page>
  );
}
