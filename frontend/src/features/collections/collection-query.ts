import { getCollectionOptions } from "@/api/generated/@tanstack/react-query.gen";
import { isNotFound, retryUnlessNotFound } from "@/lib/not-found";

export const isCollectionNotFound = isNotFound;

export const retryUnlessCollectionNotFound = retryUnlessNotFound;

export function collectionQueryOptions(collectionId: string) {
  return {
    ...getCollectionOptions({ path: { id: collectionId } }),
    retry: retryUnlessNotFound,
  };
}
