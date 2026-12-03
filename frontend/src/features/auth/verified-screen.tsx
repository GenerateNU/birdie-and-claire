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
          <CheckCircleIcon aria-hidden="true" className="size-xl text-success" />
          <Text variant="heading-m" className="text-success">
            Verified
          </Text>
        </Box>
        <Text variant="heading-m" className="italic">
          Welcome to the styler!
        </Text>
        {/* "HERE" is written in capitals because the button's own label doesn't inherit uppercase. */}
        <Text variant="caption" className="text-center uppercase">
          Click <TextButton label="HERE" onClick={onContinue} /> if you aren't redirected
          automatically
        </Text>
      </Box>
    </AuthScreen>
  );
}
