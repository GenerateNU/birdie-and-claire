import {
  ChatCenteredDotsIcon,
  EnvelopeSimpleIcon,
  FacebookLogoIcon,
  InstagramLogoIcon,
} from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  getOutfitQueryKey,
  shareOutfitMutation,
  unshareOutfitMutation,
} from "@/api/generated/@tanstack/react-query.gen";
import type { OutfitResponse } from "@/api/generated/types.gen";
import { Box, CopyField, IconButton, Modal, useToast } from "@/design-system";
import { isOutfitList } from "@/features/outfits/saved-outfits";

type ShareOutfitDialogProps = {
  outfit: Pick<OutfitResponse, "id" | "shared_at">;
  open: boolean;
  onClose: () => void;
  onClosed: () => void;
};

const SHARE_TARGETS = [
  { name: "Messages", Icon: ChatCenteredDotsIcon },
  { name: "Instagram", Icon: InstagramLogoIcon },
  { name: "Mail", Icon: EnvelopeSimpleIcon },
  { name: "Facebook", Icon: FacebookLogoIcon },
] as const;

/**
 * The Share Outfit dialog. Outfits are private until the user makes one public here, and opening the
 * dialog changes nothing. Mount it fresh for each opening, through useDialog.
 */
export function ShareOutfitDialog({ outfit, open, onClose, onClosed }: ShareOutfitDialogProps) {
  const queryClient = useQueryClient();
  const toast = useToast();

  // Awaited, so the button keeps loading until the dialog has the outfit's new state.
  async function refreshOutfit() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: getOutfitQueryKey({ path: { id: outfit.id } }) }),
      queryClient.invalidateQueries({ predicate: isOutfitList }),
    ]);
  }

  const share = useMutation({
    ...shareOutfitMutation(),
    onSuccess: async () => {
      await refreshOutfit();
      toast.show({ message: "Outfit is public", variant: "success" });
    },
    onError: () =>
      toast.show({ message: "Couldn't make the outfit public. Try again.", variant: "error" }),
  });

  const unshare = useMutation({
    ...unshareOutfitMutation(),
    onSuccess: async () => {
      await refreshOutfit();
      toast.show({ message: "Outfit is private again", variant: "success" });
    },
    onError: () => toast.show({ message: "Couldn't stop sharing. Try again.", variant: "error" }),
  });

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.show({ message: "Link copied", variant: "success" });

      return true;
    } catch {
      toast.show({
        message: "Couldn't copy the link. Select it and copy it yourself.",
        variant: "error",
      });

      return false;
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

  function shareTo(name: (typeof SHARE_TARGETS)[number]["name"], url: string) {
    const encodedUrl = encodeURIComponent(url);

    switch (name) {
      case "Messages":
        window.location.href = `sms:?body=${encodedUrl}`;
        break;
      case "Mail":
        window.location.href = `mailto:?body=${encodedUrl}`;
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

  // Built from the origin, so the link works on whichever deploy made it, previews included.
  const shareLink = outfit.shared_at === null ? null : `${window.location.origin}/o/${outfit.id}`;

  const action =
    shareLink === null
      ? {
          label: "Make public",
          variant: "primary" as const,
          onClick: () => share.mutate({ path: { id: outfit.id } }),
          loading: share.isPending,
          loadingLabel: "Making public…",
        }
      : {
          label: "Stop sharing",
          variant: "destructive" as const,
          onClick: () => unshare.mutate({ path: { id: outfit.id } }),
          loading: unshare.isPending,
          loadingLabel: "Stopping…",
        };

  return (
    <Modal
      open={open}
      onClose={onClose}
      onClosed={onClosed}
      title="Share Outfit"
      message={
        shareLink === null
          ? "Make this outfit public and share it? Anyone with the link can see it."
          : undefined
      }
      actions={[action]}
      dismissible
    >
      {shareLink !== null && (
        <Box className="flex animate-fade-in flex-col gap-lg">
          <CopyField label="Share link" value={shareLink} onCopy={() => copyLink(shareLink)} />
          <ul className="flex justify-center gap-md">
            {SHARE_TARGETS.map(({ name, Icon }) => (
              <li key={name}>
                <IconButton
                  icon={Icon}
                  // The Instagram button opens the system share sheet, which lists Instagram among
                  // other apps.
                  label={
                    name === "Instagram" ? "Share to Instagram or another app" : `Share to ${name}`
                  }
                  variant="ghost"
                  onClick={() => shareTo(name, shareLink)}
                />
              </li>
            ))}
          </ul>
        </Box>
      )}
    </Modal>
  );
}
