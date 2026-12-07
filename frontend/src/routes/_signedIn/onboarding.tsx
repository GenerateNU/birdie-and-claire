import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useIsMutating, useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";

import { replaceCurrentUserStylePreferencesMutation } from "@/api/generated/@tanstack/react-query.gen";
import { Box, Button, ImageOptionCard, Modal, Page, Text } from "@/design-system";
import { AccountError, requireAccountStatus } from "@/features/account/account";
import { takeReturnPath } from "@/features/auth/return-path";
import {
  ChoiceQuestion,
  ExploreStyle,
  OwnedPiecesLayout,
  Welcome,
} from "@/features/onboarding/onboarding-screens";
import { OnboardingStepper } from "@/features/onboarding/onboarding-stepper";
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

// The moves the Figma prototype animates, plus Welcome to the first question. It snaps on every
// other move, Bottoms to Shoes and Back included, and onboarding matches it on purpose.
const crossfadedMoves: [from: OnboardingStep, to: OnboardingStep][] = [
  ["welcome", "owns-pieces"],
  ["owns-pieces", "add-method"],
  ["owns-pieces", "explore-style"],
  ["pick-pieces", "explore-style"],
  ["explore-style", "style"],
  ["style", "neckline"],
  ["neckline", "bottoms"],
];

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

  const [preferences, setPreferences] = useState<PreferenceDraft>(noPreferences);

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
  // it before the paint, and inside a crossfade before the browser snapshots the new step.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  function goTo(next: OnboardingStep) {
    if (next === "explore-style" && step !== "style") {
      setExploreBack(step === "pick-pieces" ? "add-method" : step);
    }

    const crossfades = crossfadedMoves.some(([from, to]) => from === step && to === next);
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!crossfades || prefersReducedMotion || !("startViewTransition" in document)) {
      setStep(next);

      return;
    }

    // The browser blends a snapshot of the old screen into the new one, so parts both screens share
    // stay still. flushSync puts the new screen in the DOM before the browser snapshots it. The
    // browser calls this a frame later, so a Back click in between has already moved off `step`,
    // and this leaves it there.
    document.startViewTransition(() =>
      flushSync(() => setStep((current) => (current === step ? next : current))),
    );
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

  if (step === "welcome") {
    return <Welcome onStart={() => goTo("owns-pieces")} />;
  }

  if (step === "explore-style") {
    return <ExploreStyle onContinue={() => goTo("style")} onBack={() => goTo(exploreBack)} />;
  }

  if (!isPreferenceField(step)) {
    return (
      <OwnedPiecesLayout onBack={back === null ? null : () => goTo(back)} stage="owned-items">
        {step === "owns-pieces" && (
          <ChoiceQuestion
            heading={
              <Text variant="heading-l" className="max-sm:text-heading-m">
                Do you own any Birdie & Claire clothes?
              </Text>
            }
            options={[
              { value: "add-method", label: "Yes, I'm an existing customer!" },
              { value: "explore-style", label: "No, I'm new!" },
            ]}
            onSelect={goTo}
          />
        )}
        {(step === "add-method" || step === "pick-pieces") && (
          <ChoiceQuestion
            heading={
              <>
                <Text variant="display" className="max-sm:text-heading-l">
                  Welcome back!
                </Text>
                <Text variant="heading-m">Add your Birdie & Claire items</Text>
              </>
            }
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
      </OwnedPiecesLayout>
    );
  }

  return (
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
      <OnboardingStepper stage={step === "style" ? "style" : "fit"} />

      <Box className="flex w-full flex-1 flex-col items-center justify-center gap-lg">
        <Box className="flex flex-col items-center gap-sm text-center">
          <Text variant="display" className="max-sm:text-heading-l">
            {questions[step].prompt}
          </Text>
          {questions[step].subtitle !== undefined && (
            <Text variant="heading-m-italic">{questions[step].subtitle}</Text>
          )}
        </Box>
        <Box className="flex w-full flex-col items-center gap-md">
          <Text variant="body-l">{preferences[step].length} selected</Text>
          <Cards field={step} preferences={preferences} onToggle={toggle} disabled={saving} />
        </Box>
        <Box className="flex flex-col items-center gap-sm">
          {/* Keyed by step so a repeated Enter doesn't land on the next screen's button. Clicks past the
              first of a double-click are ignored for the same reason. */}
          <Button
            key={step}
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
        </Box>
        {step === lastField && saveMutation.isError && (
          <Text variant="body" className="text-error">
            Couldn't save your preferences. Try again.
          </Text>
        )}
      </Box>
    </Page>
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
      {options.map((option) => (
        <ImageOptionCard
          key={option.value}
          label={option.label}
          src={option.image}
          pressed={picked.includes(option.value)}
          onPressedChange={(pressed) => onToggle(field, option.value, pressed)}
          size="lg-fluid"
          selection="multi"
          fit={field === "style" ? "cover" : "contain"}
          disabled={disabled}
        />
      ))}
    </Box>
  );
}
