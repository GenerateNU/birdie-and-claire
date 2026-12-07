import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

import {
  RecommendationSetting,
  type BirdieAndClaireProductResponse,
  type RecommendationResponse,
  type RecommendationCondition,
  type RecommendationVibe,
} from "@/api/generated/types.gen";
import {
  AddTile,
  Box,
  Button,
  Chip,
  ChoiceGroup,
  ImageOptionCard,
  Modal,
  OptionTileGroup,
  Page,
  ScreenTransition,
  SegmentedControl,
  Text,
  TextArea,
} from "@/design-system";
import {
  occasions,
  specificsOptions,
  tileToApiWeather,
  vibeCards,
  weatherConditions,
  weatherTiles,
  weatherTilesForSetting,
  type SpecificsAnswer,
  type Step,
  type WeatherTile,
} from "@/features/outfits/create-outfit/create-outfit-options";
import { IncludedProductsPicker } from "@/features/outfits/create-outfit/included-products-picker";
import { Intro } from "@/features/outfits/create-outfit/intro";
import { QuestionsIntro } from "@/features/outfits/create-outfit/questions-intro";
import { ResultsScreen } from "@/features/outfits/create-outfit/results-screen";
import { Review } from "@/features/outfits/create-outfit/review";
import { StepScreen } from "@/features/outfits/create-outfit/step-screen";

/** The occasion questions, from the greeting to the results. Back on the greeting leaves the flow. */
export function CreateOutfitFlow() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("intro");
  // Set by the Edit buttons on Review and in Occasion details, so Next or Back on the edited step
  // goes back to Review.
  const [returnToReview, setReturnToReview] = useState(false);
  const [cardOccasion, setCardOccasion] = useState<string | null>(null);
  const [customOccasion, setCustomOccasion] = useState("");
  const [customOccasionOpen, setCustomOccasionOpen] = useState(false);
  const [customOccasionDraft, setCustomOccasionDraft] = useState("");
  const [weatherTile, setWeatherTile] = useState<WeatherTile | null>(null);
  const [setting, setSetting] = useState<RecommendationSetting>(RecommendationSetting.OUTDOORS);
  // A detail's value is one string, so the chips go out as one comma-separated conditions detail.
  const [conditions, setConditions] = useState<RecommendationCondition[]>([]);
  const [vibe, setVibe] = useState<RecommendationVibe | null>(null);
  const [specificsAnswer, setSpecificsAnswer] = useState<SpecificsAnswer | null>(null);
  const [includedProducts, setIncludedProducts] = useState<BirdieAndClaireProductResponse[]>([]);
  const [pickingProducts, setPickingProducts] = useState(false);
  const [custom, setCustom] = useState("");
  const [outfits, setOutfits] = useState<RecommendationResponse["outfits"]>([]);
  // A modal that moves the flow on waits to close first, so it fades out before its step leaves.
  const [nextAfterModal, setNextAfterModal] = useState<Step | null>(null);

  const chosenOccasion = cardOccasion ?? customOccasion.trim();
  const weather = weatherTile === null ? null : tileToApiWeather[weatherTile];
  // Outdoors is preselected, so the setting counts as answered only once a weather tile is picked.
  const answeredSetting = weatherTile === null ? null : setting;

  const answeredConditions =
    weatherTile === null || conditions.length === 0 ? null : conditions.join(",");

  const weatherSummary =
    weatherTile === null
      ? "None"
      : [
          weatherTiles.find((tile) => tile.value === weatherTile)?.label,
          ...weatherConditions
            .filter(({ value }) => conditions.includes(value))
            .map(({ label }) => label.toLowerCase()),
        ].join(", ");

  const canContinue = chosenOccasion !== "";

  function selectCard(occasion: string, pressed: boolean) {
    setCardOccasion(pressed ? occasion : null);

    if (pressed) {
      setCustomOccasion("");
    }
  }

  // Indoors hides the condition chips and some tiles, so a hidden pick would still reach the summary
  // and the API unless it is cleared here.
  function changeSetting(next: RecommendationSetting) {
    setSetting(next);

    if (next !== RecommendationSetting.INDOORS) {
      return;
    }

    setConditions([]);

    if (!weatherTilesForSetting(next).some((tile) => tile.value === weatherTile)) {
      setWeatherTile(null);
    }
  }

  function openCustomOccasion() {
    setCustomOccasionDraft(customOccasion);
    setCustomOccasionOpen(true);
  }

  function confirmCustomOccasion() {
    setCustomOccasion(customOccasionDraft.trim());
    setCardOccasion(null);
    setCustomOccasionOpen(false);
    setNextAfterModal("questions-intro");
  }

  function advanceAfterModal() {
    if (nextAfterModal === null) {
      return;
    }

    setNextAfterModal(null);
    advanceTo(nextAfterModal);
  }

  function withTransition(screen: ReactNode) {
    return <ScreenTransition screenKey={step}>{screen}</ScreenTransition>;
  }

  function advanceTo(next: Step) {
    if (returnToReview) {
      setReturnToReview(false);
      setStep("review");

      return;
    }

    setStep(next);
  }

  function continueFromSpecifics() {
    if (specificsAnswer === "yes") {
      setPickingProducts(true);

      return;
    }

    setIncludedProducts([]);
    advanceTo("custom");
  }

  function styleIncludedProducts(products: BirdieAndClaireProductResponse[]) {
    setIncludedProducts(products);
    setPickingProducts(false);
    setNextAfterModal("custom");
  }

  function showResults(found: RecommendationResponse["outfits"]) {
    setOutfits(found);
    setStep("results");
  }

  function goBackTo(previous: Step) {
    setReturnToReview(false);
    setStep(returnToReview ? "review" : previous);
  }

  function editFromReview(target: Step) {
    setReturnToReview(true);
    setStep(target);
  }

  if (step === "intro") {
    return withTransition(
      <Intro
        onStart={() => setStep("occasion")}
        onBack={() => void navigate({ to: "/create-outfit" })}
      />,
    );
  }

  if (step === "questions-intro") {
    return withTransition(
      <QuestionsIntro
        onStart={() => setStep("weather")}
        onSkip={() => setStep("review")}
        onBack={() => goBackTo("occasion")}
      />,
    );
  }

  if (step === "weather") {
    return withTransition(
      <StepScreen
        step="weather"
        title="What’s the weather looking like?"
        description={null}
        next={{ onClick: () => advanceTo("vibe"), disabled: weatherTile === null }}
        onBack={() => goBackTo("questions-intro")}
      >
        <Box className="flex flex-col items-center gap-xl">
          <SegmentedControl
            label="Setting"
            options={[
              { label: "Outdoors", value: RecommendationSetting.OUTDOORS },
              { label: "Indoors", value: RecommendationSetting.INDOORS },
            ]}
            value={setting}
            onValueChange={changeSetting}
          />
          <OptionTileGroup
            accessibleLabel="Weather"
            options={weatherTilesForSetting(setting)}
            value={weatherTile}
            onValueChange={setWeatherTile}
          />
          {setting === RecommendationSetting.OUTDOORS && (
            <Box
              role="group"
              aria-label="Conditions"
              className="flex animate-fade-in flex-wrap justify-center gap-xs"
            >
              {weatherConditions.map(({ label, value }) => (
                <Chip
                  key={value}
                  label={label}
                  selected={conditions.includes(value)}
                  onSelectedChange={(selected) =>
                    setConditions(
                      selected
                        ? [...conditions, value]
                        : conditions.filter((picked) => picked !== value),
                    )
                  }
                />
              ))}
            </Box>
          )}
        </Box>
      </StepScreen>,
    );
  }

  if (step === "vibe") {
    return withTransition(
      <StepScreen
        step="vibe"
        title="What vibe describes you best?"
        description={null}
        next={{ onClick: () => advanceTo("specifics"), disabled: vibe === null }}
        onBack={() => goBackTo("weather")}
      >
        <Box
          role="group"
          aria-label="Vibe"
          className="grid grid-cols-2 gap-md sm:flex sm:flex-wrap sm:justify-center sm:gap-lg"
        >
          {vibeCards.map((card) => (
            <ImageOptionCard
              key={card.vibe}
              label={card.label.toUpperCase()}
              src={card.src}
              size="lg-fluid"
              pressed={vibe === card.vibe}
              onPressedChange={(pressed) => setVibe(pressed ? card.vibe : null)}
            />
          ))}
        </Box>
      </StepScreen>,
    );
  }

  if (step === "specifics") {
    return withTransition(
      <StepScreen
        step="specifics"
        title="Are there any specific Birdie & Claire items you would like to include?"
        description={null}
        // Arrow keys select a radio, so the answer waits for Next rather than acting on select.
        next={{ onClick: continueFromSpecifics, disabled: specificsAnswer === null }}
        onBack={() => goBackTo("vibe")}
      >
        <Box className="mx-auto max-w-content-sm">
          <ChoiceGroup
            accessibleLabel="Include Birdie & Claire items?"
            options={specificsOptions}
            value={specificsAnswer}
            onValueChange={setSpecificsAnswer}
          />
        </Box>
        <Modal
          open={pickingProducts}
          onClose={() => setPickingProducts(false)}
          onClosed={advanceAfterModal}
          title="Style Birdie & Claire Items"
          actions={[]}
          dismissible
          size="lg"
        >
          {/* The modal keeps its content mounted while it fades out, and reopening then would keep
              the dismissed picks. Mounting only while open starts each opening from includedProducts. */}
          {pickingProducts && (
            <IncludedProductsPicker
              initialProducts={includedProducts}
              onStyle={styleIncludedProducts}
            />
          )}
        </Modal>
      </StepScreen>,
    );
  }

  if (step === "custom") {
    return withTransition(
      <StepScreen
        step="custom"
        title="Anything else you’d like to tell us?"
        description={
          "Fine-tune your outfit with more specific instructions and descriptions you’d want included.\nTotally optional, just a way for us to know more."
        }
        next={{ onClick: () => advanceTo("review"), disabled: false }}
        onBack={() => goBackTo("specifics")}
      >
        <TextArea
          label="Anything else you’d like to tell us"
          hideLabel
          placeholder="Make it cute…"
          maxLength={250}
          value={custom}
          onValueChange={setCustom}
          className="mx-auto w-full max-w-content-sm"
        />
      </StepScreen>,
    );
  }

  if (step === "review") {
    return withTransition(
      <Review
        occasion={chosenOccasion}
        weather={weather}
        weatherSummary={weatherSummary}
        setting={answeredSetting}
        conditions={answeredConditions}
        vibe={vibe}
        includedProducts={includedProducts}
        custom={custom.trim()}
        onEdit={editFromReview}
        onResults={showResults}
        onBack={() => setStep("custom")}
      />,
    );
  }

  if (step === "results") {
    return withTransition(
      <ResultsScreen
        occasion={chosenOccasion}
        weatherLabel={weatherTiles.find((tile) => tile.value === weatherTile)?.label ?? null}
        weatherSummary={weatherSummary}
        vibe={vibe}
        includedProducts={includedProducts}
        custom={custom.trim()}
        outfits={outfits}
        onEdit={editFromReview}
        onBack={() => setStep("review")}
      />,
    );
  }

  if (step === "occasion") {
    return withTransition(
      <Page className="flex flex-col items-center justify-center gap-xl">
        <Text variant="display" className="text-center max-md:text-heading-l">
          What’s the occasion?
        </Text>
        <Box
          role="group"
          aria-label="Occasion"
          className="grid grid-cols-2 items-start gap-md sm:flex sm:flex-wrap sm:justify-center sm:gap-lg"
        >
          {occasions.map(({ name, src }) => (
            <ImageOptionCard
              key={name}
              // A wrapping `uppercase` doesn't reach the label: Tailwind's preflight resets
              // text-transform on buttons, and the card is one.
              label={name.toUpperCase()}
              src={src}
              size="lg-fluid"
              pressed={cardOccasion === name}
              onPressedChange={(pressed) => selectCard(name, pressed)}
            />
          ))}
          <AddTile title="Something else?" label="Add your own" onClick={openCustomOccasion} />
        </Box>
        <Box className="flex flex-col items-center gap-xs">
          <Button
            label="Next"
            disabled={!canContinue}
            onClick={() => advanceTo("questions-intro")}
          />
          <Button
            label="Back"
            variant="ghost"
            size="sm"
            leadingIcon={ArrowLeftIcon}
            onClick={() => goBackTo("intro")}
          />
        </Box>
        <Modal
          open={customOccasionOpen}
          onClose={() => setCustomOccasionOpen(false)}
          onClosed={advanceAfterModal}
          title="Describe your own occasion"
          dismissible
          actions={[
            { label: "Cancel", variant: "ghost", onClick: () => setCustomOccasionOpen(false) },
            {
              label: "Continue",
              variant: "primary",
              disabled: customOccasionDraft.trim() === "",
              onClick: confirmCustomOccasion,
            },
          ]}
        >
          <TextArea
            label="Describe the occasion"
            placeholder="Type anything here, like a baby shower"
            maxLength={250}
            value={customOccasionDraft}
            onValueChange={setCustomOccasionDraft}
          />
        </Modal>
      </Page>,
    );
  }

  return step satisfies never;
}
