import { TShirtIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { Box, Divider, Modal, RowButton, Text } from "@/design-system";
import { signOut } from "@/features/account/account";
import { AllOutfitsPage } from "@/features/outfits/all-outfits-page";
import { StylePreferencesModal } from "@/features/style-preferences/style-preferences-modal";
import { useDialog } from "@/lib/use-dialog";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/settings/")({
  head: () => ({ meta: [{ title: pageTitle("Your info") }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { email } = Route.useRouteContext();
  const navigate = useNavigate();
  // Closing fades the modal out first, then leaves the page.
  const [open, setOpen] = useState(true);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const stylePreferences = useDialog<true>();
  // Signing out reloads the page, so the button stays loading until then.
  // networkMode "always": offline, the default would pause the sign-out until the network is back.
  const signOutMutation = useMutation({ mutationFn: signOut, networkMode: "always" });

  return (
    <>
      <AllOutfitsPage collectionIds={[]} />
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        onClosed={() => void navigate({ to: "/profile/outfits" })}
        title="Your Info"
        size="md"
        actions={[
          { label: "Sign out", variant: "destructive", onClick: () => setConfirmingSignOut(true) },
          { label: "Done", variant: "primary", onClick: () => setOpen(false) },
        ]}
      >
        <Box className="flex flex-col gap-lg">
          <Box className="flex flex-col gap-xs p-xs">
            <Text variant="subheading" as="h3">
              Email
            </Text>
            <Text variant="body-l">{email}</Text>
          </Box>
          <Divider className="my-xs" />
          <RowButton
            icon={TShirtIcon}
            label="Style Preferences"
            onClick={() => stylePreferences.show(true)}
          />
        </Box>
        {/* Inside the settings modal so they open as nested dialogs, not ones the first one blocks. */}
        {stylePreferences.target && (
          <StylePreferencesModal
            open={stylePreferences.open}
            onClose={stylePreferences.hide}
            onClosed={stylePreferences.clear}
          />
        )}
        <Modal
          open={confirmingSignOut}
          onClose={() => setConfirmingSignOut(false)}
          title="Are you sure you want to sign out?"
          message="You'll need to log in again to see your outfits."
          dismissible
          busy={signOutMutation.isPending}
          actions={[
            {
              label: "Cancel",
              variant: "ghost",
              onClick: () => setConfirmingSignOut(false),
              disabled: signOutMutation.isPending,
            },
            {
              label: "Sign out",
              variant: "destructive",
              onClick: () => signOutMutation.mutate(),
              loading: signOutMutation.isPending,
              loadingLabel: "Signing out…",
            },
          ]}
        />
      </Modal>
    </>
  );
}
