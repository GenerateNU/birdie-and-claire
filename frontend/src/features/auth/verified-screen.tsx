import verifiedCheck from "@/design-system/assets/auth/verified-check.svg";
import { Box, Text, TextButton } from "@/design-system";

/** How long Verified shows before moving on by itself. */
export const VERIFIED_REDIRECT_MS = 2000;

type VerifiedScreenProps = {
  onContinue: () => void;
};

export function VerifiedScreen({ onContinue }: VerifiedScreenProps) {
  return (
    <Box role="status" className="flex flex-col items-center gap-lg">
      <Box className="flex flex-col items-center gap-md">
        <img src={verifiedCheck} alt="" className="size-verified-icon" />
        {/* Held back until the check is drawing, as in the prototype. */}
        <Box>
          <Text variant="heading-m" className="text-success">
            Verified
          </Text>
        </Box>
      </Box>
      <Box>
        <Text variant="heading-m-italic">Welcome to the styler!</Text>
      </Box>
      <Box>
        <Text variant="overline" className="text-center sm:whitespace-nowrap">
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
    </Box>
  );
}
