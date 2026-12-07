import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Dialog } from "@base-ui/react/dialog";
import { useEffect, useId, useState, type ComponentProps, type ReactNode } from "react";

import {
  ModalPanel,
  type ModalAction,
  type ModalHeaderAction,
  type ModalSize,
} from "@/design-system/components/modal/modal-panel";
import { ModalOverlayContext } from "@/design-system/components/modal/modal-overlay-context";
import { Scrim } from "@/design-system/components/modal/scrim";
import { scrimMotionClasses } from "@/design-system/components/popup-motion";
import { Box } from "@/design-system/primitives/box";

type DismissProps =
  | {
      /** Lets a click outside, Esc, and a close button dismiss it. Without it, only an action closes. */
      dismissible: true;
      /**
       * While true, a click outside, Esc, and the close button don't dismiss it, because a request
       * on its way can't be called back. The caller still disables its own actions.
       */
      busy?: boolean;
    }
  | { dismissible?: false; busy?: never };

// Every modal opens over 0.3s, the time the Figma prototype takes to open Add Items, and closes
// faster. It grows slightly as it fades in; reduced motion keeps only the fade.
const popupMotionClasses =
  "transition-[opacity,transform] duration-slow data-[ending-style]:duration-fast data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 motion-safe:data-[starting-style]:scale-press motion-safe:data-[ending-style]:scale-press";

type ModalProps = DismissProps & {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  message?: string;
  actions: ModalAction[];
  leadingAction?: ModalAction;
  /** Takes the close button's place in the header. Esc and a click outside still dismiss it. */
  headerAction?: ModalHeaderAction;
  size?: ModalSize;
  centered?: boolean;
  /** Makes it a split modal. See ModalPanel. */
  image?: string | null;
  /** Where focus goes on close, when the element that opened it may be gone by then. */
  finalFocus?: ComponentProps<typeof Dialog.Popup>["finalFocus"];
  /** Called once the modal has finished closing, so a caller can unmount it after its fade. */
  onClosed?: () => void;
  children?: ReactNode;
};

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  message,
  actions,
  leadingAction,
  headerAction,
  dismissible = false,
  busy = false,
  size,
  centered,
  image,
  finalFocus,
  onClosed,
  children,
}: ModalProps) {
  const titleId = useId();
  const messageId = useId();
  const [overlay, setOverlay] = useState<HTMLElement | null>(null);
  // AlertDialog ignores outside clicks and Esc, which is what a non-dismissible modal needs.
  const ModalParts = dismissible ? Dialog : AlertDialog;
  // Base UI skips the enter transition for a dialog that mounts already open, and many callers
  // mount a modal only when it shows. Opening it a frame after mounting plays the fade in.
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => setHasMounted(true), []);

  return (
    <ModalParts.Root
      open={open && hasMounted}
      onOpenChangeComplete={(nextOpen) => {
        if (!nextOpen) {
          onClosed?.();
        }
      }}
      onOpenChange={(nextOpen) => {
        // Busy is checked here rather than by swapping to AlertDialog, which would remount the
        // content and drop whatever the running request does when it finishes.
        if (!nextOpen && !busy) {
          onClose();
        }
      }}
    >
      <ModalParts.Portal>
        <ModalParts.Backdrop render={<Scrim className={`fixed inset-0 ${scrimMotionClasses}`} />} />
        <ModalParts.Popup
          aria-labelledby={titleId}
          aria-describedby={message ? messageId : undefined}
          finalFocus={finalFocus}
          // Keeps a modal larger than the screen inside it, scrolling instead of cutting off the actions.
          // No outline: the popup takes focus when the focused button unmounts, but it isn't a control.
          className={`fixed left-1/2 top-1/2 outline-none max-h-[calc(100dvh-theme(spacing.md)*2)] max-w-[calc(100vw-theme(spacing.md)*2)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto ${popupMotionClasses}`}
        >
          <ModalPanel
            title={title}
            subtitle={subtitle}
            message={message}
            actions={actions}
            leadingAction={leadingAction}
            headerAction={headerAction}
            size={size}
            centered={centered}
            image={image}
            onClose={dismissible ? onClose : undefined}
            busy={busy}
            titleId={titleId}
            messageId={messageId}
          >
            <ModalOverlayContext.Provider value={overlay}>{children}</ModalOverlayContext.Provider>
          </ModalPanel>
          {/* Lays out nothing itself, so what a SidePanel portals in is positioned against the
              popup and covers the whole modal. */}
          <Box ref={setOverlay} className="contents" />
        </ModalParts.Popup>
      </ModalParts.Portal>
    </ModalParts.Root>
  );
}
