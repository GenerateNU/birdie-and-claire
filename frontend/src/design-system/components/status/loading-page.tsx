import { Spinner } from "@/design-system/components/status/spinner";
import { Page } from "@/design-system/primitives/page";

/** A whole page that is still loading: a spinner in the middle of the screen. */
export function LoadingPage() {
  return (
    <Page className="flex animate-fade-in items-center justify-center text-primary">
      <Spinner />
    </Page>
  );
}
