import { getCollectionOptions } from "@/api/generated/@tanstack/react-query.gen";
import { retryUnlessNotFound } from "@/lib/not-found";

export function collectionQueryOptions(collectionId: string) {
  return {
    ...getCollectionOptions({ path: { id: collectionId } }),
    retry: retryUnlessNotFound,
  };
}
