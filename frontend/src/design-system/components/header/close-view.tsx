import { XIcon } from "@phosphor-icons/react";
import { useCanGoBack, useRouter } from "@tanstack/react-router";

import { IconButton } from "@/design-system/components/buttons/icon-button";

export function CloseView({
  label,
  home = false,
  className,
}: {
  label: string;
  home?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const canGoBack = useCanGoBack();

  function close() {
    if (!home && canGoBack) {
      router.history.back();

      return;
    }

    void router.navigate({ to: "/", replace: true });
  }

  return (
    <IconButton icon={XIcon} label={label} variant="ghost" onClick={close} className={className} />
  );
}
