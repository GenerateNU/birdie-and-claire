import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

import addPiecesPhoto from "@/design-system/assets/onboarding/add-pieces.jpg";
import ownsPiecesPhoto from "@/design-system/assets/onboarding/owns-pieces.jpg";
import welcomeCenter from "@/design-system/assets/onboarding/welcome-center.jpg";
import welcomeLeft from "@/design-system/assets/onboarding/welcome-left.jpg";
import welcomeRight from "@/design-system/assets/onboarding/welcome-right.jpg";
import { Box, Button, CardImage, ChoiceGroup, CloseView, Logo, Page, Text } from "@/design-system";
import {
  questionLeave,
  stripPhotoMotion,
  welcomeCardMotion,
  welcomePhotosMotion,
} from "@/features/onboarding/onboarding-motion";
import { OnboardingStepper, type OnboardingStage } from "@/features/onboarding/onboarding-stepper";
import { fitFields, questions } from "@/features/style-preferences/style-preferences";

const MotionBox = motion.create(Box);

const welcomePhotos = [welcomeLeft, welcomeCenter, welcomeRight];

type WelcomeProps = {
  onStart: () => void;
  /** Back from the next screen zooms the photos and card back in, in place of rising the card's parts. */
  enteredBack: boolean;
};

export function Welcome({ onStart, enteredBack }: WelcomeProps) {
  const reducedMotion = useReducedMotion();
  const entrance = enteredBack && !reducedMotion ? "away" : false;

  return (
    <Page className="relative flex items-center justify-center overflow-hidden">
      <CloseView label="Close onboarding" home className="absolute left-md top-md z-10 bg-card" />
      <MotionBox
        className="absolute inset-0 grid grid-cols-3"
        variants={welcomePhotosMotion}
        initial={entrance}
        animate="shown"
        exit="leave"
      >
        {welcomePhotos.map((photo) => (
          <CardImage key={photo} src={photo} className="size-full" />
        ))}
      </MotionBox>
      <Box className="max-w-full">
        <MotionBox
          className="relative flex w-onboarding-card max-w-full flex-col items-center bg-card text-center"
          variants={welcomeCardMotion}
          initial={entrance}
          animate="shown"
          exit="leave"
        >
          <Box>
            <Logo className="h-logo-onboarding w-logo-onboarding object-cover object-bottom" />
          </Box>
          <Box className="flex w-full flex-col items-center gap-md p-xxl">
            <Box className="flex flex-col items-center gap-xs">
              <Box>
                <Text variant="heading-l" className="max-sm:text-heading-m sm:whitespace-nowrap">
                  Let’s Get To Know You!
                </Text>
              </Box>
              <Box>
                <Text variant="body-l">
                  Enter your preferences so the styler can personalize your recommendations!
                </Text>
              </Box>
            </Box>
            <Box className="w-full">
              <Button label="Start" className="w-full" onClick={onStart} />
            </Box>
          </Box>
        </MotionBox>
      </Box>
    </Page>
  );
}

const fitFieldNames = new Intl.ListFormat("en", { type: "conjunction" }).format(
  fitFields.map((field) => questions[field].name.toLowerCase()),
);

type ExploreStyleProps = {
  onContinue: () => void;
  onBack: () => void;
};

export function ExploreStyle({ onContinue, onBack }: ExploreStyleProps) {
  return (
    <Page className="relative flex flex-col items-center justify-center max-sm:gap-xl">
      <Button
        label="Back"
        leadingIcon={ArrowLeftIcon}
        variant="ghost"
        className="absolute left-md top-md max-sm:static max-sm:self-start"
        onClick={onBack}
      />
      {/* Slower than the other screens on purpose: design wants shoppers to pause and read this one. */}
      <Box className="flex flex-col items-center gap-xxl text-center">
        <Box>
          <Text variant="heading-l" className="max-sm:text-heading-m">
            Now let’s explore your style and preferences!
          </Text>
        </Box>
        <Box>
          <Text variant="heading-m-italic">
            Input your vibe and preferences for {fitFieldNames}
          </Text>
        </Box>
        <Box>
          <Button label="Let’s go" trailingIcon={ArrowRightIcon} onClick={onContinue} />
        </Box>
      </Box>
    </Page>
  );
}

export type OwnedPiecesQuestion = "owns" | "add";

const stripPhotos: { question: OwnedPiecesQuestion; src: string }[] = [
  { question: "owns", src: ownsPiecesPhoto },
  { question: "add", src: addPiecesPhoto },
];

type OwnedPiecesLayoutProps = {
  onBack: (() => void) | null;
  /** A new question swaps the photo and fades the old question out before the new one rises in. */
  question: OwnedPiecesQuestion;
  previousStage: OnboardingStage;
  children: ReactNode;
};

/** The owned-items screen. Its two questions share it, so only the photo and the question change. */
export function OwnedPiecesLayout({
  onBack,
  question,
  previousStage,
  children,
}: OwnedPiecesLayoutProps) {
  const reducedMotion = useReducedMotion();

  return (
    <Page className="flex">
      {/* The strip and the answers need about 1000px side by side, so narrower screens drop the strip. */}
      <Box className="fixed left-0 top-0 h-screen w-onboarding-photo overflow-hidden max-lg:hidden">
        {stripPhotos.map((photo) => (
          <MotionBox
            key={photo.question}
            className="absolute inset-0"
            variants={stripPhotoMotion}
            initial={false}
            animate={photo.question === question ? "on" : "off"}
          >
            <CardImage src={photo.src} className="size-full" />
          </MotionBox>
        ))}
      </Box>
      <Box className="relative flex min-w-0 flex-1 flex-col items-center pt-xxxl lg:ml-onboarding-photo">
        {onBack && (
          <Button
            label="Back"
            leadingIcon={ArrowLeftIcon}
            variant="ghost"
            className="absolute -left-md -top-md max-sm:static max-sm:self-start"
            onClick={onBack}
          />
        )}
        <OnboardingStepper stage="owned-items" previousStage={previousStage} />
        <Box className="flex w-full flex-1 flex-col items-center justify-center">
          <AnimatePresence mode="wait" initial={false}>
            <MotionBox
              key={question}
              className="flex w-full flex-col items-center"
              exit={reducedMotion ? undefined : questionLeave}
            >
              {children}
            </MotionBox>
          </AnimatePresence>
        </Box>
      </Box>
    </Page>
  );
}

type ChoiceQuestionProps<T extends string> = {
  title: string;
  /** Welcome back's second line. With one, the title is set larger, as in Figma. */
  subtitle: string | null;
  options: { value: T; label: string; subtitle?: string; disabled?: boolean }[];
  onSelect: (value: T) => void;
};

export function ChoiceQuestion<T extends string>({
  title,
  subtitle,
  options,
  onSelect,
}: ChoiceQuestionProps<T>) {
  return (
    <Box className="flex w-full flex-col items-center gap-xxl">
      <Box className="flex flex-col items-center gap-xs text-center">
        <Box>
          {subtitle === null ? (
            <Text variant="heading">{title}</Text>
          ) : (
            <Text variant="heading-l" className="max-sm:text-heading-m">
              {title}
            </Text>
          )}
        </Box>
        {subtitle !== null && (
          <Box>
            <Text variant="heading-m">{subtitle}</Text>
          </Box>
        )}
      </Box>
      <Box className="w-onboarding-choices max-w-full">
        <ChoiceGroup options={options} value={null} onValueChange={onSelect} hideRadio />
      </Box>
    </Box>
  );
}
