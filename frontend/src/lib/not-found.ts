import type { ErrorModel } from "@/api/generated/types.gen";

const MAX_RETRIES = 3;

/** Whether a request for one thing by ID found nothing of the user's. huma answers 422 for an ID
 * that isn't a UUID, which can't name anything either. */
export function isNotFound(error: ErrorModel | null): boolean {
  return error?.status === 404 || error?.status === 422;
}

/** A query `retry` for a request naming one thing: asking again won't make a missing one appear. */
export function retryUnlessNotFound(failureCount: number, error: ErrorModel): boolean {
  return !isNotFound(error) && failureCount < MAX_RETRIES;
}
