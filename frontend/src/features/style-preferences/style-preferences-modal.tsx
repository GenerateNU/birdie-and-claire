import { NotePencilIcon } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  getCurrentUserQueryKey,
  replaceCurrentUserStylePreferencesMutation,
} from "@/api/generated/@tanstack/react-query.gen";
import type { CurrentUserResponse, StylePreferences } from "@/api/generated/types.gen";
import {
  Box,
  CardImage,
  ErrorState,
  ImageOptionCard,
  Modal,
  Skeleton,
  useToast,
} from "@/design-system";
import { currentUserQuery } from "@/features/account/account";
import {
  draftFromPreferences,
  preferenceFields,
  preferencesFromDraft,
  questions,
  samePreferences,
  togglePreference,
  type PreferenceField,
} from "@/features/style-preferences/style-preferences";

const title = "Style Preferences";

function savedPreferences(user: CurrentUserResponse): StylePreferences {
  // The route guard sends users without preferences to onboarding, so this only happens if the
  // row changed after the account status was cached.
  if (user.style_preferences === undefined) {
    throw new Error("no style preferences are saved yet");
  }

  return user.style_preferences;
}

function photoFit(field: PreferenceField) {
  return field === "style" ? "cover" : "contain";
}

type StylePreferencesModalProps = {
  open: boolean;
  onClose: () => void;
  onClosed: () => void;
};

/** Shows the saved preferences, with a pencil that switches to editing them. Mount it fresh for
 * each opening, through useDialog. */
export function StylePreferencesModal({ open, onClose, onClosed }: StylePreferencesModalProps) {
  const preferencesQuery = useQuery({ ...currentUserQuery(), select: savedPreferences });

  // One modal throughout, so loading, an error, and the preferences swap inside it instead of one
  // modal closing as another opens.
  if (preferencesQuery.data === undefined) {
    return (
      <Modal
        open={open}
        onClose={onClose}
        onClosed={onClosed}
        title={title}
        size="md"
        dismissible
        actions={[]}
      >
        {preferencesQuery.isPending ? (
          <Box role="status" aria-label="Loading your style preferences" className="flex gap-sm">
            {[0, 1, 2].map((card) => (
              <Skeleton key={card} className="h-card-xxs w-card-xxs" />
            ))}
          </Box>
        ) : (
          // Checked rather than isError, so a failed background refetch keeps the preferences on
          // screen.
          <ErrorState
            message="Couldn't load your style preferences."
            onRetry={() => void preferencesQuery.refetch()}
            retrying={preferencesQuery.isFetching}
          />
        )}
      </Modal>
    );
  }

  return (
    <StylePreferencesDialog
      saved={preferencesQuery.data}
      open={open}
      onClose={onClose}
      onClosed={onClosed}
    />
  );
}

type StylePreferencesDialogProps = {
  saved: StylePreferences;
  open: boolean;
  onClose: () => void;
  onClosed: () => void;
};

function StylePreferencesDialog({ saved, open, onClose, onClosed }: StylePreferencesDialogProps) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const savedPicks = draftFromPreferences(saved);
  const [draft, setDraft] = useState(savedPicks);

  const saveMutation = useMutation({
    ...replaceCurrentUserStylePreferencesMutation(),
    onSuccess: (user) => {
      queryClient.setQueryData(getCurrentUserQueryKey(), user);
      stopEditing();
    },
    onError: () =>
      toast.show({ message: "Couldn't save your preferences. Try again.", variant: "error" }),
  });

  const saving = saveMutation.isPending;

  // The pencil, Cancel, and Save each leave with the view they're in, so focus moves to the view
  // that replaces it: the first card when editing starts, the pencil when it ends.
  function focusAfterSwitch(selector: string) {
    requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus());
  }

  function startEditing() {
    setDraft(savedPicks);
    setEditing(true);
    focusAfterSwitch("[data-preferences-edit] button");
  }

  function stopEditing() {
    setEditing(false);
    focusAfterSwitch('[aria-label="Edit style preferences"]');
  }

  if (!editing) {
    return (
      <Modal
        open={open}
        onClose={onClose}
        onClosed={onClosed}
        title={title}
        size="md"
        dismissible
        headerAction={{
          icon: NotePencilIcon,
          label: "Edit style preferences",
          onClick: startEditing,
        }}
        actions={[]}
      >
        <Box key="view" className="flex animate-fade-in flex-col gap-md">
          {preferenceFields
            .filter((field) => savedPicks[field].length > 0)
            .map((field) => (
              <Box key={field} className="flex flex-wrap gap-sm">
                {questions[field].options
                  .filter((option) => savedPicks[field].some((picked) => picked === option.value))
                  .map((option) => (
                    <Box key={option.value} className="flex w-card-xxs flex-col gap-xs">
                      <Box className="h-card-xxs bg-surface">
                        <CardImage src={option.image} fit={photoFit(field)} className="size-full" />
                      </Box>
                      <Box className="break-words px-xxs text-label-l-strong">{option.label}</Box>
                    </Box>
                  ))}
              </Box>
            ))}
        </Box>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      onClosed={onClosed}
      title={title}
      size="md"
      dismissible
      busy={saving}
      actions={[
        {
          label: "Cancel",
          variant: "ghost",
          onClick: stopEditing,
          disabled: saving,
        },
        {
          label: "Save",
          variant: "primary",
          onClick: () => saveMutation.mutate({ body: preferencesFromDraft(draft) }),
          disabled: samePreferences(preferencesFromDraft(draft), saved),
          loading: saving,
          loadingLabel: "Saving…",
        },
      ]}
    >
      <Box key="edit" data-preferences-edit className="flex animate-fade-in flex-col gap-md">
        {preferenceFields.map((field) => (
          <Box key={field} className="flex flex-wrap gap-sm">
            {questions[field].options.map((option) => (
              <ImageOptionCard
                key={option.value}
                label={option.label}
                src={option.image}
                pressed={draft[field].some((picked) => picked === option.value)}
                onPressedChange={(pressed) =>
                  setDraft((current) => togglePreference(current, field, option.value, pressed))
                }
                size="xs"
                selection="multi"
                fit={photoFit(field)}
                framed
                disabled={saving}
              />
            ))}
          </Box>
        ))}
      </Box>
    </Modal>
  );
}
