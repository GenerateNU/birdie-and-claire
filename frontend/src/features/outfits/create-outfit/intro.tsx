import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";

import { getCurrentUserOptions } from "@/api/generated/@tanstack/react-query.gen";
import { Box, Button, ErrorState, Page, Spinner, Text } from "@/design-system";
import { firstName } from "@/features/account/first-name";

type IntroProps = {
  onStart: () => void;
  onBack: () => void;
};

export function Intro({ onStart, onBack }: IntroProps) {
  const firstNameQuery = useQuery({ ...getCurrentUserOptions(), select: firstName });

  const backButton = (
    <Button label="Back" variant="ghost" size="sm" leadingIcon={ArrowLeftIcon} onClick={onBack} />
  );

  if (firstNameQuery.isPending) {
    return <Spinner />;
  }

  if (firstNameQuery.data === undefined) {
    // Back stays here, so a failed account load doesn't trap the user on this step.
    return (
      <Box className="flex flex-col items-center gap-md">
        <ErrorState
          message="Couldn't load your account."
          onRetry={() => void firstNameQuery.refetch()}
        />
        {backButton}
      </Box>
    );
  }

  return (
    <Page className="flex flex-col">
      <Box className="flex flex-1 flex-col items-center justify-center gap-xl text-center">
        <Box className="flex flex-col gap-xs">
          <Text variant="display">Hi there, {firstNameQuery.data}!</Text>
          <Text variant="body-l">Let’s figure out what occasion you need styling for</Text>
        </Box>
        <Box className="flex flex-col items-center gap-xs">
          <Button label="Let’s go" trailingIcon={ArrowRightIcon} onClick={onStart} />
          {backButton}
        </Box>
      </Box>
    </Page>
  );
}
