import { CheckCircleIcon } from "@phosphor-icons/react";

import { Box, Text, TextButton } from "@/design-system";
import { AuthScreen } from "@/features/auth/auth-screen";

type VerifiedScreenProps = {
  onContinue: () => void;
};

export function VerifiedScreen({ onContinue }: VerifiedScreenProps) {
  return (
    <AuthScreen cardWidth="content">
      <Box role="status" className="flex flex-col items-center gap-lg">
        <Box className="flex flex-col items-center gap-md">
          {/* Figma draws Phosphor's circle edge to edge, so the view box crops the icon's empty margin. */}
          <CheckCircleIcon
            aria-hidden="true"
            viewBox="24 24 208 208"
            className="size-verified-icon p-xxxs text-success"
          />
          <Text variant="heading-m" className="text-success">
            Verified
          </Text>
        </Box>
        <Text variant="heading-m-italic">Welcome to the styler!</Text>
        <Text variant="overline" className="text-center">
          Click{" "}
          <TextButton
            label="HERE"
            onClick={onContinue}
            typography="overline"
            className="underline"
          />{" "}
          if you aren’t redirected automatically
        </Text>
      </Box>
    </AuthScreen>
  );
}
