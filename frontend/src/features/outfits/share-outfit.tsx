import {
  ChatCenteredDotsIcon,
  EnvelopeSimpleIcon,
  ExportIcon,
  FacebookLogoIcon,
  InstagramLogoIcon,
} from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { shareOutfitMutation } from "@/api/generated/@tanstack/react-query.gen";
import {
  Button,
  CopyField,
  ErrorState,
  IconButton,
  Modal,
  Spinner,
  useToast,
} from "@/design-system";

type ShareOutfitProps = {
  outfitId: string;
};

const SHARE_TARGETS = [
  { name: "Messages", Icon: ChatCenteredDotsIcon },
  { name: "Instagram", Icon: InstagramLogoIcon },
  { name: "Mail", Icon: EnvelopeSimpleIcon },
  { name: "Facebook", Icon: FacebookLogoIcon },
] as const;

/** The Share button and the dialog it opens, which holds the outfit's public link. */
export function ShareOutfit({ outfitId }: ShareOutfitProps) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const share = useMutation(shareOutfitMutation());

  function makeLink() {
    share.mutate({ path: { id: outfitId } });
  }

  function openDialog() {
    setOpen(true);

    // The link never changes once made, so one successful request is enough.
    if (share.data === undefined) {
      makeLink();
    }
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.show({ message: "Link copied", variant: "success" });
    } catch {
      toast.show({
        message: "Couldn't copy the link. Select it and copy it yourself.",
        variant: "error",
      });
    }
  }

  async function shareToInstagram(url: string) {
    if (!navigator.share) {
      toast.show({
        message: "Sharing isn't available here. Copy the link instead.",
        variant: "error",
      });

      return;
    }

    try {
      await navigator.share({ url });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      toast.show({ message: "Couldn't open sharing. Copy the link instead.", variant: "error" });
    }
  }

  // sms: and mailto: links give no result when nothing handles them, which is common on desktop. Opening a
  // handler moves focus away from the page, so a page that still has focus afterwards had none.
  function openApp(href: string, appName: string) {
    let left = false;

    const markLeft = () => {
      left = true;
    };

    window.addEventListener("blur", markLeft, { once: true });
    document.addEventListener("visibilitychange", markLeft, { once: true });
    window.location.href = href;

    window.setTimeout(() => {
      window.removeEventListener("blur", markLeft);
      document.removeEventListener("visibilitychange", markLeft);

      if (!left) {
        toast.show({
          message: `Couldn't open ${appName}. Copy the link instead.`,
          variant: "error",
        });
      }
    }, 1500);
  }

  function shareTo(name: (typeof SHARE_TARGETS)[number]["name"], url: string) {
    const encodedUrl = encodeURIComponent(url);

    switch (name) {
      case "Messages":
        openApp(`sms:?body=${encodedUrl}`, "Messages");
        break;
      case "Mail":
        openApp(`mailto:?body=${encodedUrl}`, "Mail");
        break;
      case "Facebook":
        window.open(
          `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
          "_blank",
          "noopener,noreferrer",
        );
        break;
      case "Instagram":
        void shareToInstagram(url);
        break;
    }
  }

  // The API answers with a path, so the link works on whichever deploy made it, previews included.
  const shareLink = share.isSuccess ? `${window.location.origin}${share.data.url}` : null;

  return (
    <>
      <Button label="Share" size="sm" leadingIcon={ExportIcon} onClick={openDialog} />
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Share Outfit"
        actions={[]}
        dismissible
      >
        {share.isPending && <Spinner />}
        {share.isError && (
          <ErrorState message="Couldn't make a share link. Try again." onRetry={makeLink} />
        )}
        {shareLink !== null && (
          <CopyField label="Share link" value={shareLink} onCopy={() => void copyLink(shareLink)} />
        )}
        <ul className="flex justify-center gap-md">
          {SHARE_TARGETS.map(({ name, Icon }) => (
            <li key={name}>
              <IconButton
                icon={Icon}
                label={`Share to ${name}`}
                variant="ghost"
                disabled={shareLink === null}
                onClick={() => {
                  if (shareLink !== null) shareTo(name, shareLink);
                }}
              />
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
