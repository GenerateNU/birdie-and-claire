import { useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

import {
  RecommendationSetting,
  type BirdieAndClaireProductResponse,
  type RecommendationResponse,
  type RecommendationCondition,
  type RecommendationVibe,
} from "@/api/generated/types.gen";
import { ScreenTransition } from "@/design-system";
import {
  tileToApiWeather,
  weatherConditions,
  weatherTiles,
  weatherTilesForSetting,
  type SpecificsAnswer,
  type Step,
  type WeatherTile,
} from "@/features/outfits/create-outfit/create-outfit-options";
import { CustomStep } from "@/features/outfits/create-outfit/custom-step";
import { Intro } from "@/features/outfits/create-outfit/intro";
import { OccasionStep } from "@/features/outfits/create-outfit/occasion-step";
import { QuestionsIntro } from "@/features/outfits/create-outfit/questions-intro";
import { ResultsScreen } from "@/features/outfits/create-outfit/results-screen";
import { Review } from "@/features/outfits/create-outfit/review";
import { SpecificsStep } from "@/features/outfits/create-outfit/specifics-step";
import { VibeStep } from "@/features/outfits/create-outfit/vibe-step";
import { WeatherStep } from "@/features/outfits/create-outfit/weather-step";

/** The occasion questions, from the greeting to the results. Back on the greeting leaves the flow. */
export function CreateOutfitFlow() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("intro");
  // Set by the Edit buttons on Review and in Occasion details, so Next or Back on the edited step
  // goes back to Review.
  const [returnToReview, setReturnToReview] = useState(false);
  const [cardOccasion, setCardOccasion] = useState<string | null>(null);
  const [customOccasion, setCustomOccasion] = useState("");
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

  function chooseCustomOccasion(occasion: string) {
    setCustomOccasion(occasion);
    setCardOccasion(null);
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
      <WeatherStep
        setting={setting}
        onSettingChange={changeSetting}
        weatherTile={weatherTile}
        onWeatherTileChange={setWeatherTile}
        conditions={conditions}
        onConditionsChange={setConditions}
        onNext={() => advanceTo("vibe")}
        onBack={() => goBackTo("questions-intro")}
      />,
    );
  }

  if (step === "vibe") {
    return withTransition(
      <VibeStep
        vibe={vibe}
        onVibeChange={setVibe}
        onNext={() => advanceTo("specifics")}
        onBack={() => goBackTo("weather")}
      />,
    );
  }

  if (step === "specifics") {
    return withTransition(
      <SpecificsStep
        answer={specificsAnswer}
        onAnswerChange={setSpecificsAnswer}
        onNext={continueFromSpecifics}
        onBack={() => goBackTo("vibe")}
        picker={{
          open: pickingProducts,
          includedProducts,
          onStyle: styleIncludedProducts,
          onClose: () => setPickingProducts(false),
          onClosed: advanceAfterModal,
        }}
      />,
    );
  }

  if (step === "custom") {
    return withTransition(
      <CustomStep
        custom={custom}
        onCustomChange={setCustom}
        onNext={() => advanceTo("review")}
        onBack={() => goBackTo("specifics")}
      />,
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
      <OccasionStep
        cardOccasion={cardOccasion}
        customOccasion={customOccasion}
        onSelectCard={selectCard}
        onCustomOccasion={chooseCustomOccasion}
        onCustomOccasionClosed={advanceAfterModal}
        canContinue={canContinue}
        onNext={() => advanceTo("questions-intro")}
        onBack={() => goBackTo("intro")}
      />,
    );
  }

  return step satisfies never;
}
