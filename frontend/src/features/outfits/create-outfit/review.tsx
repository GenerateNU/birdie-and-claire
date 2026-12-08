import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import type {
  BirdieAndClaireProductResponse,
  ErrorModel,
  RecommendationResponse,
  RecommendationSetting,
  RecommendationVibe,
  RecommendationWeather,
} from "@/api/generated/types.gen";
import { Box, Button, Page, Text, useToast } from "@/design-system";
import { AnswerList } from "@/features/outfits/create-outfit/answer-list";
import type { Step } from "@/features/outfits/create-outfit/create-outfit-options";
import { delay } from "@/features/outfits/create-outfit/delay";
import {
  LoadingScreen,
  preloadLoadingScreenImages,
} from "@/features/outfits/create-outfit/loading-screen";
import {
  isRateLimited,
  recommendOutfits,
} from "@/features/outfits/create-outfit/recommend-outfits";
import { useWarmEmbedder } from "@/lib/use-warm-embedder";

// The loading screen stays up for a random 5 to 10 seconds, even when the outfits come back sooner.
function loadingScreenMs() {
  return 5000 + Math.random() * 5000;
}

type ReviewProps = {
  occasion: string;
  // Null when the shopper skipped the questions.
  weather: RecommendationWeather | null;
  weatherSummary: string;
  // Null when the shopper didn't answer the weather question.
  setting: RecommendationSetting | null;
  // Comma-separated, or null when no chip or no weather tile was picked.
  conditions: string | null;
  vibe: RecommendationVibe | null;
  includedProducts: BirdieAndClaireProductResponse[];
  // Empty when the shopper skipped Custom.
  custom: string;
  onEdit: (step: Step) => void;
  onResults: (outfits: RecommendationResponse["outfits"]) => void;
  onBack: () => void;
};

export function Review({
  occasion,
  weather,
  weatherSummary,
  setting,
  conditions,
  vibe,
  includedProducts,
  custom,
  onEdit,
  onResults,
  onBack,
}: ReviewProps) {
  const toast = useToast();
  const abortController = useRef(new AbortController());
  const restoreFocus = useRef(false);
  // A cold embedder takes tens of seconds, so start it while the user reviews.
  useWarmEmbedder();

  useEffect(() => {
    preloadLoadingScreenImages();
  }, []);

  const recommendMutation = useMutation({
    mutationFn: async (signal: AbortSignal) => {
      const minimumWait = delay(loadingScreenMs(), signal);
      // A failed or empty request returns before anything awaits the wait, and leaving aborts it.
      minimumWait.catch(() => undefined);

      const outfits = await recommendOutfits(
        occasion,
        weather,
        setting,
        conditions,
        vibe,
        includedProducts.map((product) => product.id),
        custom,
        signal,
      );

      // An empty result goes straight back to Review with a toast, so only results wait.
      if (outfits.length > 0) {
        await minimumWait;
      }

      return outfits;
    },
    onSuccess: (outfits, signal) => {
      if (signal.aborted) {
        return;
      }

      if (outfits.length === 0) {
        toast.show({
          message:
            "Couldn't build a full outfit for that, try changing the weather, vibe or custom details",
          variant: "error",
        });

        return;
      }

      onResults(outfits);
    },
    onError: (error, signal) => {
      if (signal.aborted) {
        return;
      }

      // SAFETY: the API client throws an ApiError, which carries the response's status. Any other
      // failure, such as a dropped connection, has none, and isRateLimited reads it as undefined.
      if (isRateLimited(error as ErrorModel)) {
        toast.show({
          message: "You're creating outfits too fast. Wait a minute and try again.",
          variant: "error",
        });

        return;
      }

      toast.show({
        message: "Couldn't get outfit recommendations. Try again in a moment.",
        variant: "error",
      });
    },
  });

  useEffect(() => {
    // StrictMode mounts twice, and the first unmount aborts the controller, so make a fresh one.
    abortController.current = new AbortController();

    // Leaving the page cancels a pending request, so it can't open the results afterwards.
    return () => abortController.current.abort();
  }, []);

  if (recommendMutation.isPending) {
    return (
      <LoadingScreen
        occasion={occasion}
        onBack={() => {
          abortController.current.abort();
          abortController.current = new AbortController();
          restoreFocus.current = true;
          recommendMutation.reset();
        }}
      />
    );
  }

  return (
    <Page className="relative flex flex-col items-center justify-center gap-xl">
      <Button
        label="Back"
        variant="ghost"
        leadingIcon={ArrowLeftIcon}
        className="absolute left-md top-md max-sm:static max-sm:self-start"
        onClick={onBack}
      />
      <Text variant="display">Let’s Review</Text>
      <Box className="w-full max-w-content-xl">
        <AnswerList
          occasion={occasion}
          weatherSummary={weatherSummary}
          vibe={vibe}
          includedProducts={includedProducts}
          custom={custom}
          onEdit={onEdit}
        />
      </Box>
      <Button
        className="mt-md"
        label="Create outfits"
        // After a failed request the loading screen unmounts, so focus would otherwise fall to the body.
        autoFocus={restoreFocus.current || !recommendMutation.isIdle}
        onClick={() => recommendMutation.mutate(abortController.current.signal)}
      />
    </Page>
  );
}
