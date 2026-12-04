import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { warmEmbedderMutation } from "@/api/generated/@tanstack/react-query.gen";

const warmEmbedderMutationKey = ["warm-embedder"];

/** Starts the embedder when a screen that will need it opens, since a cold one takes tens of
 * seconds. Best effort, and skipped while another warm-up is still running. */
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
