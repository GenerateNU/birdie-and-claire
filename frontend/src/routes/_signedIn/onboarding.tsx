import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "motion/react";
import { useLayoutEffect, useState } from "react";

import {
  clearCurrentUserBirdieAndClairePiecesMutation,
  replaceCurrentUserStylePreferencesMutation,
} from "@/api/generated/@tanstack/react-query.gen";
import { Box, Button, ImageOptionCard, Modal, Page, Text, useToast } from "@/design-system";
import { AccountError, requireAccountStatus } from "@/features/account/account";
import { takeReturnPath } from "@/features/auth/return-path";
import {
  ghostLeave,
  OnboardingRise,
  riseStagger,
  screenFade,
} from "@/features/onboarding/onboarding-motion";
import {
  ChoiceQuestion,
  ExploreStyle,
  OwnedPiecesLayout,
  Welcome,
} from "@/features/onboarding/onboarding-screens";
import { OnboardingStepper, type OnboardingStage } from "@/features/onboarding/onboarding-stepper";
import { invalidateOwnedPieces } from "@/features/pieces/birdie-and-claire-catalog";
import { saveOwnedPiecesMutationKey, PiecePicker } from "@/features/pieces/piece-picker";
import {
  fitFields,
  noPreferences,
  preferencesFromDraft,
  questions,
  togglePreference,
  type PreferenceDraft,
  type PreferenceField,
  type PreferenceValue,
} from "@/features/style-preferences/style-preferences";

export const Route = createFileRoute("/_signedIn/onboarding")({
  beforeLoad: ({ context }) => requireAccountStatus(context, ["needs-preferences"]),
  errorComponent: AccountError,
  component: Onboarding,
});

const introSteps = [
  "welcome",
  "owns-pieces",
  "add-method",
  "pick-pieces",
  "explore-style",
] as const;

type IntroStep = (typeof introSteps)[number];

type OnboardingStep = IntroStep | PreferenceField;

const fieldOrder: PreferenceField[] = ["style", ...fitFields];

function isPreferenceField(step: OnboardingStep): step is PreferenceField {
  return !introSteps.some((introStep) => introStep === step);
}

const lastField = fieldOrder[fieldOrder.length - 1];

function stageOf(step: OnboardingStep): OnboardingStage | null {
  if (isPreferenceField(step)) {
    return step === "style" ? "style" : "fit";
  }

  return step === "welcome" || step === "explore-style" ? null : "owned-items";
}

const MotionBox = motion.create(Box);

// Leaving for Welcome, the owned-items screen fades out over it. Leaving forward, it goes at once.
const ownedPiecesScreen: Variants = {
  ...screenFade,
  leave: (next: OnboardingStep) =>
    next === "welcome" ? ghostLeave : { opacity: 1, transition: { duration: 0 } },
};

function previousStep(step: OnboardingStep): OnboardingStep | null {
  if (isPreferenceField(step)) {
    const index = fieldOrder.indexOf(step);

    return index === 0 ? "explore-style" : fieldOrder[index - 1];
  }

  switch (step) {
    case "welcome":
    case "explore-style":
      return null;
    case "owns-pieces":
      return "welcome";
    case "add-method":
      return "owns-pieces";
    case "pick-pieces":
      return "add-method";
  }
}

function Onboarding() {
  const [step, setStep] = useState<OnboardingStep>("welcome");
  const [exploreBack, setExploreBack] = useState<OnboardingStep>("owns-pieces");
  const [lastStep, setLastStep] = useState<OnboardingStep | null>(null);
  // The stage the last stepper showed, which the next one fills on from.
  const [lastStage, setLastStage] = useState<OnboardingStage>("owned-items");
  // A preference screen keeps its place between neckline, bottoms, and shoes. Only the question it
  // opened on gets the full rise; later ones ease in quicker.
  const [firstFieldOnScreen, setFirstFieldOnScreen] = useState<PreferenceField | null>(null);
  const reducedMotion = useReducedMotion();

  const [preferences, setPreferences] = useState<PreferenceDraft>(noPreferences);
  const queryClient = useQueryClient();
  const toast = useToast();

  const clearPieces = useMutation({
    ...clearCurrentUserBirdieAndClairePiecesMutation(),
    onSuccess: () => invalidateOwnedPieces(queryClient),
    onError: () =>
      toast.show({ message: "Couldn't clear your owned pieces. Try again.", variant: "error" }),
  });

  const saveMutation = useMutation({
    ...replaceCurrentUserStylePreferencesMutation(),
    // Has to stay a full page load. The cached account status never expires, so a router
    // navigation would send the user straight back here.
    onSuccess: () => window.location.assign(takeReturnPath() ?? "/"),
  });

  const savingPieces = useIsMutating({ mutationKey: saveOwnedPiecesMutationKey }) > 0;

  // Still saving while the reload starts, so the buttons don't come back on in between.
  const saving = saveMutation.isPending || saveMutation.isSuccess;

  const back = previousStep(step);

  // The steps share one route, so the browser would keep the last step's scroll position, and a
  // phone that scrolled down to Next would open the next step partway down. A layout effect moves
  // it before the paint.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  function goTo(next: OnboardingStep) {
    if (next === "explore-style" && step !== "style") {
      setExploreBack(step === "pick-pieces" ? "add-method" : step);
    }

    const shownStage = stageOf(step);

    if (shownStage !== null) {
      setLastStage(shownStage);
    }

    if (isPreferenceField(next) && stageOf(next) !== shownStage) {
      setFirstFieldOnScreen(next);
    }

    setLastStep(step);
    setStep(next);
  }

  function toggle(field: PreferenceField, value: PreferenceValue, pressed: boolean) {
    setPreferences((current) => togglePreference(current, field, value, pressed));
  }

  function nextFieldOrFinish(field: PreferenceField) {
    if (field === lastField) {
      saveMutation.mutate({ body: preferencesFromDraft(preferences) });

      return;
    }

    goTo(fieldOrder[fieldOrder.indexOf(field) + 1]);
  }

  function nextButtonLabel(field: PreferenceField) {
    if (preferences[field].length === 0) {
      return "No preference";
    }

    return field === lastField ? "Finish" : "Next";
  }

  function screen() {
    if (step === "welcome") {
      return (
        <MotionBox key="welcome" exit={reducedMotion ? undefined : ghostLeave}>
          <Welcome onStart={() => goTo("owns-pieces")} enteredBack={lastStep !== null} />
        </MotionBox>
      );
    }

    if (step === "explore-style") {
      return (
        <MotionBox
          key="explore-style"
          variants={screenFade}
          initial={reducedMotion ? false : "hidden"}
          animate="shown"
        >
          <ExploreStyle onContinue={() => goTo("style")} onBack={() => goTo(exploreBack)} />
        </MotionBox>
      );
    }

    if (!isPreferenceField(step)) {
      return (
        <MotionBox
          key="owned-pieces"
          variants={ownedPiecesScreen}
          initial={reducedMotion ? false : "hidden"}
          animate="shown"
          exit={reducedMotion ? undefined : "leave"}
        >
          <OwnedPiecesLayout
            onBack={back === null || clearPieces.isPending ? null : () => goTo(back)}
            question={step === "owns-pieces" ? "owns" : "add"}
            previousStage={lastStage}
          >
            {step === "owns-pieces" ? (
              <ChoiceQuestion
                title="Do you own any Birdie & Claire clothes?"
                subtitle={null}
                options={[
                  {
                    value: "add-method",
                    label: "Yes, I’m an existing customer!",
                    disabled: clearPieces.isPending,
                  },
                  {
                    value: "explore-style",
                    label: "No, I’m new!",
                    disabled: clearPieces.isPending,
                  },
                ]}
                onSelect={(next) => {
                  if (next === "explore-style") {
                    clearPieces.mutate({}, { onSuccess: () => goTo("explore-style") });
                  } else {
                    goTo("add-method");
                  }
                }}
              />
            ) : (
              <ChoiceQuestion
                title="Welcome back!"
                subtitle="Add your Birdie & Claire Items"
                options={[
                  {
                    value: "pick-pieces",
                    label: "Add owned items manually",
                    subtitle: "Bring me to the Birdie & Claire catalog",
                  },
                ]}
                onSelect={goTo}
              />
            )}
          </OwnedPiecesLayout>
          <Modal
            open={step === "pick-pieces"}
            onClose={() => goTo("add-method")}
            title="Add Items"
            subtitle="You can always add more items in settings later!"
            actions={[]}
            dismissible
            busy={savingPieces}
            size="lg"
          >
            <PiecePicker onSaved={() => goTo("explore-style")} fitsPhones />
          </Modal>
        </MotionBox>
      );
    }

    const switched = step !== firstFieldOnScreen;

    return (
      <MotionBox key={step === "style" ? "style" : "fit"}>
        <Page className="relative flex flex-col items-center gap-xl py-md">
          {back !== null && (
            <Button
              label="Back"
              leadingIcon={ArrowLeftIcon}
              variant="ghost"
              className="absolute left-md top-md max-sm:static max-sm:self-start"
              disabled={saving}
              onClick={() => goTo(back)}
            />
          )}
          <OnboardingStepper stage={step === "style" ? "style" : "fit"} previousStage={lastStage} />

          <Box className="flex w-full flex-1 flex-col items-center justify-center gap-lg">
            <OnboardingRise
              key={`prompt-${step}`}
              intro={switched}
              delay={switched ? 0 : riseStagger}
              duration={switched ? 0.5 : 1}
              className="flex flex-col items-center gap-sm text-center"
            >
              <Text variant="heading-l" className="max-sm:text-heading-m">
                {questions[step].prompt}
              </Text>
              {questions[step].subtitle !== undefined && (
                <Text variant="heading-m-italic">{questions[step].subtitle}</Text>
              )}
            </OnboardingRise>
            <Box className="flex w-full flex-col items-center gap-md">
              <OnboardingRise delay={riseStagger * 3} duration={1}>
                <Text variant="body-l">{preferences[step].length} selected</Text>
              </OnboardingRise>
              <Cards
                key={step}
                field={step}
                preferences={preferences}
                onToggle={toggle}
                disabled={saving}
              />
            </Box>
            {/* Keyed by step so a repeated Enter doesn't land on the next screen's button. Clicks past
                the first of a double-click are ignored for the same reason. */}
            <OnboardingRise key={`next-${step}`} delay={0.45} duration={0.5}>
              <Button
                label={nextButtonLabel(step)}
                variant={preferences[step].length === 0 ? "secondary" : "primary"}
                className="w-onboarding-next"
                loading={saving}
                onClick={(event) => {
                  if (event.detail > 1) {
                    return;
                  }

                  nextFieldOrFinish(step);
                }}
              />
            </OnboardingRise>
            {step === lastField && saveMutation.isError && (
              <Text variant="body" className="text-error">
                Couldn't save your preferences. Try again.
              </Text>
            )}
          </Box>
        </Page>
      </MotionBox>
    );
  }

  // popLayout lifts a screen that is leaving out of the flow, so it can fade out over the next one.
  return (
    <AnimatePresence mode="popLayout" custom={step}>
      {screen()}
    </AnimatePresence>
  );
}

type CardsProps = {
  field: PreferenceField;
  preferences: PreferenceDraft;
  onToggle: (field: PreferenceField, value: PreferenceValue, pressed: boolean) => void;
  disabled: boolean;
};

function Cards({ field, preferences, onToggle, disabled }: CardsProps) {
  const { options } = questions[field];
  const picked: readonly PreferenceValue[] = preferences[field];

  // Five shoe cards in a row are wider than a 1280px screen. On lg they shrink to stay on one row,
  // so the step fits the screen height instead of wrapping to a second row.
  return (
    <Box className="grid w-full grid-cols-2 gap-lg sm:flex sm:flex-wrap sm:justify-center lg:flex-nowrap">
      {options.map((option, index) => (
        // A grid cell on phones, so the card fills it; a flex box from sm up, so the card can still
        // shrink to keep a row of five on one line.
        <OnboardingRise
          key={option.value}
          delay={0.45 + 0.06 * index}
          duration={0.5}
          className="grid min-w-0 sm:flex"
        >
          <ImageOptionCard
            label={option.label}
            src={option.image}
            pressed={picked.includes(option.value)}
            onPressedChange={(pressed) => onToggle(field, option.value, pressed)}
            size="lg-fluid"
            selection="multi"
            fit={field === "style" ? "cover" : "contain"}
            disabled={disabled}
          />
        </OnboardingRise>
      ))}
    </Box>
  );
}
