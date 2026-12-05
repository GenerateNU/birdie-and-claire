/** Retry once, then hold the error state until the person presses retry. */
export const RETRY_ONCE = {
  retry: 1,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;
