import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { warmEmbedderMutation } from "@/api/generated/@tanstack/react-query.gen";

const warmEmbedderMutationKey = ["warm-embedder"];

/** Starts the embedder ahead of a screen's first embed, since a cold start takes tens of seconds. */
export function useWarmEmbedder() {
  const queryClient = useQueryClient();

  const { mutate: warmEmbedder } = useMutation({
    ...warmEmbedderMutation(),
    mutationKey: warmEmbedderMutationKey,
  });

  useEffect(() => {
    if (queryClient.isMutating({ mutationKey: warmEmbedderMutationKey }) === 0) {
      warmEmbedder({});
    }
  }, [queryClient, warmEmbedder]);
}
