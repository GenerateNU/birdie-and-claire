import { ArrowRightIcon, TShirtIcon } from "@phosphor-icons/react";
import { useRouteContext } from "@tanstack/react-router";
import { useState } from "react";

import { Box, Divider, Modal, Text } from "@/design-system";
import { signOut } from "@/features/account/account";
import { StylePreferencesModal } from "@/features/style-preferences/style-preferences-modal";

/** Your Info, with style preferences and sign out, over whatever page is open. Mount it only while
 * it shows. */
export function SettingsModal({ onClose }: { onClose: () => void }) {
  // Home is outside /_signedIn, so this reads whichever route is open. Both give the email.
  const email = useRouteContext({ strict: false, select: (context) => context.email });
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [showingStylePreferences, setShowingStylePreferences] = useState(false);

  return (
    <>
      {/* Hidden while the sign out confirmation is up, and back if it's cancelled. */}
      <Modal
        open={!confirmingSignOut}
        onClose={onClose}
        title="Your Info"
        size="md"
        actions={[
          { label: "Sign out", variant: "destructive", onClick: () => setConfirmingSignOut(true) },
          { label: "Done", variant: "primary", onClick: onClose },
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
