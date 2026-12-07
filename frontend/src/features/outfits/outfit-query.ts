import { getOutfitOptions } from "@/api/generated/@tanstack/react-query.gen";
import { retryUnlessNotFound } from "@/lib/not-found";

/** The outfit query both outfit pages share, so moving between them doesn't refetch. */
export function outfitQueryOptions(outfitId: string) {
  return {
    ...getOutfitOptions({ path: { id: outfitId } }),
    retry: retryUnlessNotFound,
  };
}
