import { ArrowRightIcon, TShirtIcon } from "@phosphor-icons/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { Box, Divider, Modal, Text } from "@/design-system";
import { signOut } from "@/features/account/account";
import { AllOutfitsPage } from "@/features/outfits/all-outfits-page";
import { StylePreferencesModal } from "@/features/style-preferences/style-preferences-modal";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/settings/")({
  component: SettingsPage,
});

function SettingsPage() {
  const { email } = Route.useRouteContext();
  const navigate = useNavigate();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [showingStylePreferences, setShowingStylePreferences] = useState(false);

  return (
    <>
      <AllOutfitsPage collectionIds={[]} />
      {/* Hidden while the sign out confirmation is up, and back if it's cancelled. */}
      <Modal
        open={!confirmingSignOut}
        onClose={() => void navigate({ to: "/profile/outfits" })}
        title="Your Info"
        size="md"
        actions={[
          { label: "Sign out", variant: "destructive", onClick: () => setConfirmingSignOut(true) },
          {
            label: "Done",
            variant: "primary",
            onClick: () => void navigate({ to: "/profile/outfits" }),
          },
        ]}
      >
        <Box className="flex flex-col gap-lg">
          <Box className="flex flex-col gap-xs p-xs">
            <Text variant="subheading">Email</Text>
            <Text variant="body-l">{email}</Text>
          </Box>
          <Divider className="my-xs" />
          <button
            type="button"
            onClick={() => setShowingStylePreferences(true)}
            className="flex items-center justify-between border border-primary bg-card px-lg py-md hover:bg-hover focus-ring"
          >
            <Box className="flex items-center gap-sm text-heading-s">
              <TShirtIcon size={20} aria-hidden="true" />
              Style Preferences
            </Box>
            <ArrowRightIcon size={16} aria-hidden="true" />
          </button>
        </Box>
        {/* Inside the settings modal so it opens as a nested dialog, not one the first one blocks. */}
        {showingStylePreferences && (
          <StylePreferencesModal onClose={() => setShowingStylePreferences(false)} />
        )}
      </Modal>
      <Modal
        open={confirmingSignOut}
        onClose={() => setConfirmingSignOut(false)}
        title="Are you sure you want to sign out?"
        message="You will need to sign back in after signing out."
        dismissible
        actions={[
          { label: "Cancel", variant: "ghost", onClick: () => setConfirmingSignOut(false) },
          { label: "Sign out", variant: "destructive", onClick: () => void signOut() },
        ]}
      />
    </>
  );
}
