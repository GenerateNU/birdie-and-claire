import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react";
import { motion, type Variants } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";

import hero from "@/design-system/assets/landing/hero.jpg";
import welcomeCenter from "@/design-system/assets/onboarding/welcome-center.jpg";
import welcomeLeft from "@/design-system/assets/onboarding/welcome-left.jpg";
import welcomeRight from "@/design-system/assets/onboarding/welcome-right.jpg";
import { Box, Button, CardImage, ChoiceGroup, Logo, Page, Text, TextButton } from "@/design-system";
import { signOut } from "@/features/account/account";
import { MotionDuration } from "@/design-system/tokens/motion";
import { Spacing } from "@/design-system/tokens/spacing";
import { OnboardingStepper } from "@/features/onboarding/onboarding-stepper";
import { fitFields, questions } from "@/features/style-preferences/style-preferences";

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
      <Box className="relative flex w-onboarding-card max-w-full flex-col items-center gap-xxl bg-card px-lg pb-xl text-center sm:px-xxl sm:pb-xxl">
        <Logo className="w-logo-onboarding" />
        <Box className="flex w-full flex-col items-center gap-md">
          <Box className="flex flex-col items-center gap-xs">
            <Text variant="display" className="max-sm:text-heading-l">
              Let's Get To Know You!
            </Text>
            <Text variant="body-l">
              Enter your preferences so the styler can personalize your recommendations!
            </Text>
          </Box>
          <Button label="Start" className="w-full" onClick={onStart} />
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
  onBack: () => void;
};

export function ExploreStyle({ onContinue, onBack }: ExploreStyleProps) {
  const continueOnTimer = useEffectEvent(onContinue);
  // Any key or press means the shopper is reading or heading back, so the screen stops moving on
  // by itself.
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held) {
      return;
    }

    const timer = setTimeout(() => continueOnTimer(), autoContinueMs);

    return () => clearTimeout(timer);
  }, [held]);

  return (
    <Page
      className="relative flex items-center justify-center"
      onKeyDown={() => setHeld(true)}
      onPointerDown={() => setHeld(true)}
    >
      <Button
        label="Back"
        leadingIcon={ArrowLeftIcon}
        variant="ghost"
        className="absolute left-md top-md"
        onClick={onBack}
      />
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
  children: ReactNode;
};

// The screens after Welcome use the landing hero as a stand-in until design exports their photos.
export function OwnedPiecesLayout({ onBack, children }: OwnedPiecesLayoutProps) {
  return (
    <Page className="flex">
      {/* 73% keeps the stand-in hero's subject centered in the strip. The strip and the answers
          need about 1000px side by side, so narrower screens drop the strip. */}
      <CardImage
        src={hero}
        className="fixed left-0 top-0 h-dvh w-onboarding-photo object-[73%_50%] max-lg:hidden"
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
        <OnboardingStepper stage="owned-items" />
        <Box className="flex w-full flex-1 flex-col items-center justify-center">{children}</Box>
      </Box>
    </Page>
  );
}

type ChoiceQuestionProps<T extends string> = {
  heading: ReactNode;
  /** The question as plain text, which names the choices for screen readers. */
  label: string;
  options: { value: T; label: string; subtitle?: string }[];
  onSelect: (value: T) => void;
};

/** A question answered by picking a row, which moves the flow on. */
export function ChoiceQuestion<T extends string>({
  heading,
  label,
  options,
  onSelect,
}: ChoiceQuestionProps<T>) {
  const [value, setValue] = useState<T | null>(null);
  // Read in the click that follows a change, before the state update renders.
  const valueRef = useRef<T | null>(null);
  const advanceTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(advanceTimer.current), []);

  function choose(next: T) {
    valueRef.current = next;
    setValue(next);
  }

  // Moves on after the picked row has shown as checked for a moment, so the press is confirmed.
  function advance() {
    const picked = valueRef.current;

    if (picked === null) {
      return;
    }

    window.clearTimeout(advanceTimer.current);
    advanceTimer.current = window.setTimeout(() => onSelect(picked), MotionDuration.fast);
  }

  // Choosing and moving on are separate. Arrow keys only choose: Base UI selects with a synthetic
  // click on the hidden input, whose detail is 0. A pointer click moves on even on the row already
  // checked, so a step reopens after Back; Space and Enter move on from the keyboard.
  return (
    <Box className="flex w-full flex-col items-center gap-xl">
      <Box className="flex flex-col items-center gap-xs text-center">{heading}</Box>
      <Box
        className="w-onboarding-choices max-w-full"
        onClick={(event) => {
          if (event.detail > 0) {
            advance();
          }
        }}
        onKeyUp={(event) => {
          if (event.key === " " || event.key === "Enter") {
            advance();
          }
        }}
      >
        <ChoiceGroup
          accessibleLabel={label}
          options={options}
          value={value}
          onValueChange={choose}
          hideRadio
        />
      </Box>
    </Box>
  );
}
