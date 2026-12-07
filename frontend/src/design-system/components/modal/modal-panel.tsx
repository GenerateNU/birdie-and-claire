import { XIcon, type Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { Button } from "@/design-system/components/buttons/button";
import { IconButton } from "@/design-system/components/buttons/icon-button";
import type { ButtonVariant } from "@/design-system/components/buttons/variant";
import { CardImage } from "@/design-system/components/cards/card-image";
import { Box } from "@/design-system/primitives/box";

export type ModalAction = {
  label: string;
  onClick: () => void;
  variant: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  /** What a screen reader hears while it loads, like "Saving…". */
  loadingLabel?: string;
};

/** An icon button in the header, such as an edit pencil. */
export type ModalHeaderAction = {
  icon: Icon;
  label: string;
  onClick: () => void;
};

export type ModalSize = "sm" | "md" | "lg";

const modalWidthClasses = {
  sm: "w-modal-sm",
  md: "w-modal-md",
  lg: "w-modal-lg",
} as const;

function ModalImage({ image }: { image: string | null }) {
  if (image === null) {
    return <Box className="w-modal-image shrink-0 bg-surface max-md:hidden" />;
  }

  return <CardImage src={image} className="w-modal-image shrink-0 max-md:hidden" />;
}

function ModalActionButton({ action }: { action: ModalAction }) {
  return (
    <Button
      label={action.label}
      variant={action.variant}
      onClick={action.onClick}
      disabled={action.disabled}
      loading={action.loading}
      loadingLabel={action.loadingLabel}
    />
  );
}

type ModalPanelProps = {
  title: string;
  /** A line under the title, in the header. */
  subtitle?: string;
  message?: string;
  /** Content between the message and the actions, for a modal that shows more than text. */
  children?: ReactNode;
  actions: ModalAction[];
  /** Sits at the left of the action row, apart from `actions`. */
  leadingAction?: ModalAction;
  size?: ModalSize;
  centered?: boolean;
  /** Shows the close button. */
  onClose?: () => void;
  /** Takes the close button's place in the header. */
  headerAction?: ModalHeaderAction;
  /** Disables the close button. */
  busy?: boolean;
  /** Makes it a split modal: a photo beside the content, or the surface color for `null`. A split
   * modal is always the large width. */
  image?: string | null;
  titleId?: string;
  messageId?: string;
};

/** The modal itself, without the scrim or the portal, so it can also sit in the page. */
export function ModalPanel({
  title,
  subtitle,
  message,
  children,
  actions,
  leadingAction,
  size = "sm",
  centered = false,
  onClose,
  headerAction,
  busy = false,
  image,
  titleId,
  messageId,
}: ModalPanelProps) {
  const widthClasses = modalWidthClasses[image === undefined ? size : "lg"];

  return (
    <Box
      className={`${widthClasses} flex max-w-full bg-card text-primary shadow-modal ${centered ? "rounded-xl" : ""}`}
    >
      {image !== undefined && <ModalImage image={image} />}
      <Box className="flex min-w-0 flex-1 flex-col">
        <Box className="flex items-center gap-md border-b px-md py-lg sm:px-xl">
          <Box className="flex min-w-0 flex-1 flex-col gap-xxs break-words">
            <h2
              id={titleId}
              className={`font-serif text-heading-s sm:text-heading-m ${centered ? "text-center" : ""}`}
            >
              {title}
            </h2>
            {subtitle && <p className="text-body-m text-secondary">{subtitle}</p>}
          </Box>
          {headerAction && (
            <IconButton
              icon={headerAction.icon}
              label={headerAction.label}
              variant="ghost"
              size="sm"
              onClick={headerAction.onClick}
            />
          )}
          {onClose && !headerAction && (
            <IconButton
              icon={XIcon}
              label="Close"
              variant="ghost"
              size="sm"
              onClick={onClose}
              disabled={busy}
            />
          )}
        </Box>
        <Box className="flex flex-col gap-lg px-md py-lg sm:px-xl">
          {message && (
            <p id={messageId} className="text-body-m text-secondary">
              {message}
            </p>
          )}
          {children}
        </Box>
        {(actions.length > 0 || leadingAction) && (
          <Box className="flex flex-wrap items-center gap-sm px-md pb-lg sm:px-xl">
            {leadingAction && <ModalActionButton action={leadingAction} />}
            <Box className="ml-auto flex flex-wrap items-center justify-end gap-sm">
              {/* Keyed by position, so a button whose label changes, like Make public to Stop
                  sharing, keeps focus. */}
              {actions.map((action, index) => (
                <ModalActionButton key={index} action={action} />
              ))}
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
}
