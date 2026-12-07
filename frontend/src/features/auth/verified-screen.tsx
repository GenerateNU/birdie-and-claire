import { CheckCircleIcon } from "@phosphor-icons/react";

import { Box, Text, TextButton } from "@/design-system";
import { AuthScreen } from "@/features/auth/auth-screen";

type VerifiedScreenProps = {
  onContinue: () => void;
};

export function VerifiedScreen({ onContinue }: VerifiedScreenProps) {
  return (
    <AuthScreen>
      <Box role="status" className="flex flex-col items-center gap-lg">
        <Box className="flex flex-col items-center gap-md">
          <CheckCircleIcon
            aria-hidden="true"
            className="size-xl text-success motion-safe:animate-pop-in"
          />
          <Text variant="heading-m" as="h1" className="text-success">
            Verified
          </Text>
        </Box>
        <Text variant="heading-m" className="italic">
          Welcome to the styler!
        </Text>
        {/* "HERE" is written in capitals because the button's own label doesn't inherit uppercase.
            Its accessible name starts with the visible word, and says where it goes. */}
        <Text variant="caption" className="text-center uppercase">
          Click <TextButton label="HERE" accessibleLabel="Here to continue" onClick={onContinue} />{" "}
          if you aren't redirected automatically.
        </Text>
      </Box>
    </AuthScreen>
  );
}
