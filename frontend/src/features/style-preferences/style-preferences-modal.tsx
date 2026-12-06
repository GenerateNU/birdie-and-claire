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
  Checkbox,
  ErrorState,
  ImageOptionCard,
  Modal,
  Spinner,
  useToast,
} from "@/design-system";
import { currentUserQuery } from "@/features/account/account";
import {
  includeOnePiecesLabel,
  preferenceFields,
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
  onClose: () => void;
};

/** Shows the saved preferences, with a pencil that switches to editing them. Mount it only while
 * it is showing. */
export function StylePreferencesModal({ onClose }: StylePreferencesModalProps) {
  const preferencesQuery = useQuery({ ...currentUserQuery(), select: savedPreferences });

  if (preferencesQuery.isPending) {
    return (
      <Modal open onClose={onClose} title={title} size="md" dismissible actions={[]}>
        <Spinner />
      </Modal>
    );
  }

  // Checked rather than isError, so a failed background refetch keeps the preferences on screen.
  if (preferencesQuery.data === undefined) {
    return (
      <Modal open onClose={onClose} title={title} size="md" dismissible actions={[]}>
        <ErrorState
          message="Couldn't load your style preferences."
          onRetry={() => void preferencesQuery.refetch()}
        />
      </Modal>
    );
  }

  return <StylePreferencesDialog saved={preferencesQuery.data} onClose={onClose} />;
}

type StylePreferencesDialogProps = {
  saved: StylePreferences;
  onClose: () => void;
};

function StylePreferencesDialog({ saved, onClose }: StylePreferencesDialogProps) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(saved);

  const saveMutation = useMutation({
    ...replaceCurrentUserStylePreferencesMutation(),
    onSuccess: (user) => {
      queryClient.setQueryData(getCurrentUserQueryKey(), user);
      setEditing(false);
    },
    onError: () =>
      toast.show({ message: "Couldn't save your preferences. Try again.", variant: "error" }),
  });

  const saving = saveMutation.isPending;

  function startEditing() {
    setDraft(saved);
    setEditing(true);
  }

  if (!editing) {
    return (
      <Modal
        open
        onClose={onClose}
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
        <Box className="flex flex-col gap-md">
          {preferenceFields
            .filter((field) => saved[field].length > 0)
            .map((field) => (
              <Box key={field} className="flex flex-wrap gap-sm">
                {questions[field].options
                  .filter((option) => saved[field].some((picked) => picked === option.value))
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
      open
      onClose={onClose}
      title={title}
      size="md"
      dismissible
      busy={saving}
      actions={[
        {
          label: "Cancel",
          variant: "ghost",
          onClick: () => setEditing(false),
          disabled: saving,
        },
        {
          label: "Done",
          variant: "primary",
          onClick: () => saveMutation.mutate({ body: draft }),
          disabled: samePreferences(draft, saved),
          loading: saving,
        },
      ]}
    >
      <Box className="flex flex-col gap-md">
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
        <Checkbox
          label={includeOnePiecesLabel}
          checked={draft.include_one_pieces}
          onCheckedChange={(checked) =>
            setDraft((current) => ({ ...current, include_one_pieces: checked }))
          }
          disabled={saving}
        />
      </Box>
    </Modal>
  );
}
