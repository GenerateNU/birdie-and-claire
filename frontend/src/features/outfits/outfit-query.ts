import { getOutfitOptions } from "@/api/generated/@tanstack/react-query.gen";
import { isNotFound, retryUnlessNotFound } from "@/lib/not-found";

export const isOutfitNotFound = isNotFound;

export const retryUnlessOutfitNotFound = retryUnlessNotFound;

/** The outfit query both outfit pages share, so moving between them doesn't refetch. */
export function outfitQueryOptions(outfitId: string) {
  return {
    ...getOutfitOptions({ path: { id: outfitId } }),
    retry: retryUnlessNotFound,
  };
}
