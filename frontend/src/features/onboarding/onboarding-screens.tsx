import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react";
import { motion, type Variants } from "motion/react";
import { useEffect, useEffectEvent, type ReactNode } from "react";

import hero from "@/design-system/assets/landing/hero.jpg";
import welcomeCenter from "@/design-system/assets/onboarding/welcome-center.jpg";
import welcomeLeft from "@/design-system/assets/onboarding/welcome-left.jpg";
import welcomeRight from "@/design-system/assets/onboarding/welcome-right.jpg";
import { Box, Button, CardImage, ChoiceGroup, Logo, Page, Text, TextButton } from "@/design-system";
import { signOut } from "@/features/account/account";
import { Spacing } from "@/design-system/tokens/spacing";
import { OnboardingStepper, type OnboardingStage } from "@/features/onboarding/onboarding-stepper";
import { fitFields, questions } from "@/features/style-preferences/style-preferences";

// The screens after Welcome reuse the landing hero until design exports their photos.

const welcomePhotos = [welcomeLeft, welcomeCenter, welcomeRight];

type WelcomeProps = {
  onStart: () => void;
};

export function Welcome({ onStart }: WelcomeProps) {
  return (
    <Page className="relative flex items-center justify-center overflow-hidden">
      <Box className="absolute inset-0 grid grid-cols-3">
        {welcomePhotos.map((photo) => (
          <CardImage key={photo} src={photo} className="size-full" />
        ))}
      </Box>
      <Box className="relative flex w-onboarding-card flex-col items-center gap-xxl bg-card px-xxl pb-xxl text-center">
        <Logo className="w-logo-onboarding" />
        <Box className="flex w-full flex-col items-center gap-md">
          <Box className="flex flex-col items-center gap-xs">
            <Text variant="display" className="max-sm:text-heading-l">
              Let's Get To Know You!
            </Text>
            <Text variant="body-l">
              Enter your preferences and style so the styler can personalize some recommendations!
            </Text>
          </Box>
          <Button label="Start" className="w-full" onClick={onStart} />
          {/* The way out of onboarding, now that the exit X is gone. */}
          <TextButton label="Sign out" leadingIcon={ArrowLeftIcon} onClick={() => void signOut()} />
        </Box>
      </Box>
    </Page>
  );
}

const fitFieldNames = new Intl.ListFormat("en", { type: "conjunction" }).format(
  fitFields.map((field) => questions[field].name.toLowerCase()),
);

const MotionBox = motion.create(Box);

// Slower than the app's default transition on purpose: design wants shoppers to pause and read
// this screen before they continue. Reduced motion keeps the fade and drops the rise.
const exploreStyleReveal: Variants = {
  hidden: { opacity: 0, y: Spacing.lg },
  shown: { opacity: 1, y: 0, transition: { duration: 1, ease: [0.16, 1, 0.3, 1] } },
};

// The Figma prototype's 2s. The reveal above only finishes at about 2s too, so Let's go appears as
// the screen leaves. That trade was chosen on purpose over holding the screen longer.
const autoContinueMs = 2000;

type ExploreStyleProps = {
  onContinue: () => void;
};

export function ExploreStyle({ onContinue }: ExploreStyleProps) {
  const continueOnTimer = useEffectEvent(onContinue);

  useEffect(() => {
    const timer = setTimeout(() => continueOnTimer(), autoContinueMs);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Page className="flex items-center justify-center">
      <MotionBox
        className="flex flex-col items-center gap-xxl text-center"
        initial="hidden"
        animate="shown"
        transition={{ staggerChildren: 0.5 }}
      >
        <MotionBox variants={exploreStyleReveal}>
          <Text variant="display" className="max-sm:text-heading-l">
            Now let’s explore your style and preferences!
          </Text>
        </MotionBox>
        <MotionBox variants={exploreStyleReveal}>
          <Text variant="heading-m-italic">
            Input your vibe and preferences for {fitFieldNames}!
          </Text>
        </MotionBox>
        <MotionBox variants={exploreStyleReveal}>
          <Button label="Let’s go" trailingIcon={ArrowRightIcon} onClick={onContinue} />
        </MotionBox>
      </MotionBox>
    </Page>
  );
}

type OwnedPiecesLayoutProps = {
  onBack: (() => void) | null;
  stage: OnboardingStage;
  children: ReactNode;
};

export function OwnedPiecesLayout({ onBack, stage, children }: OwnedPiecesLayoutProps) {
  return (
    <Page className="flex">
      {/* 73% keeps the stand-in hero's subject centered in the strip. The strip and the answers
          need about 1000px side by side, so narrower screens drop the strip. */}
      <CardImage
        src={hero}
        className="fixed left-0 top-0 h-screen w-onboarding-photo object-[73%_50%] max-lg:hidden"
      />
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
        <OnboardingStepper stage={stage} />
        <Box className="flex w-full flex-1 flex-col items-center justify-center">{children}</Box>
      </Box>
    </Page>
  );
}

type ChoiceQuestionProps<T extends string> = {
  heading: ReactNode;
  options: { value: T; label: string; subtitle?: string }[];
  onSelect: (value: T) => void;
};

export function ChoiceQuestion<T extends string>({
  heading,
  options,
  onSelect,
}: ChoiceQuestionProps<T>) {
  return (
    <Box className="flex w-full flex-col items-center gap-xl">
      <Box className="flex flex-col items-center gap-xs text-center">{heading}</Box>
      <Box className="w-onboarding-choices max-w-full">
        <ChoiceGroup options={options} value={null} onValueChange={onSelect} hideRadio />
      </Box>
    </Box>
  );
}
