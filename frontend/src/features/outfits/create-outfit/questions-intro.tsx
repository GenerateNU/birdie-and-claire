import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react";

import { Box, Button, Page, Text } from "@/design-system";

type QuestionsIntroProps = {
  onStart: () => void;
  onSkip: () => void;
  onBack: () => void;
};

export function QuestionsIntro({ onStart, onSkip, onBack }: QuestionsIntroProps) {
  return (
    <Page className="relative flex flex-col items-center justify-center gap-xl text-center">
      <Button
        label="Back"
        variant="ghost"
        leadingIcon={ArrowLeftIcon}
        className="absolute left-md top-md max-sm:static max-sm:self-start"
        onClick={onBack}
      />
      <Box className="flex max-w-content-md flex-col gap-lg">
        <Text variant="display">Sounds like a plan!</Text>
        <Text variant="body-l">
          To better style you to your personal and event preferences, answer a few additional
          questions about the occasion. This step is optional, but more information will help us
          style you better!
        </Text>
      </Box>
      <Button label="Let’s go" trailingIcon={ArrowRightIcon} onClick={onStart} />
      <Button label="Skip" variant="ghost" size="sm" onClick={onSkip} />
    </Page>
  );
}
