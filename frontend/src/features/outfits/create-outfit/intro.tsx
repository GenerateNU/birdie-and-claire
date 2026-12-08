import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";

import { Box, Button, ErrorState, Page, Spinner, Text } from "@/design-system";
import { currentUserQuery } from "@/features/account/account";

type IntroProps = {
  onStart: () => void;
  onBack: () => void;
};

export function Intro({ onStart, onBack }: IntroProps) {
  const firstNameQuery = useQuery({ ...currentUserQuery(), select: (user) => user.first_name });

  const backButton = (
    <Button
      label="Back"
      variant="ghost"
      leadingIcon={ArrowLeftIcon}
      className="absolute left-md top-md max-sm:static max-sm:self-start"
      onClick={onBack}
    />
  );

  if (firstNameQuery.isPending) {
    return <Spinner />;
  }

  if (firstNameQuery.data === undefined) {
    // Back stays here, so a failed account load doesn't trap the user on this step.
    return (
      <Page className="relative flex flex-col items-center gap-md">
        {backButton}
        <ErrorState
          message="Couldn't load your account."
          onRetry={() => void firstNameQuery.refetch()}
        />
      </Page>
    );
  }

  return (
    <Page className="relative flex flex-col">
      {backButton}
      <Box className="flex flex-1 flex-col items-center justify-center gap-xl text-center">
        <Box className="flex flex-col gap-xs">
          <Text variant="display">
            {firstNameQuery.data === "" ? "Hi there!" : `Hi there, ${firstNameQuery.data}!`}
          </Text>
          <Text variant="body-l">Let’s figure out what occasion you need styling for</Text>
        </Box>
        <Button label="Let’s go" trailingIcon={ArrowRightIcon} onClick={onStart} />
      </Box>
    </Page>
  );
}
