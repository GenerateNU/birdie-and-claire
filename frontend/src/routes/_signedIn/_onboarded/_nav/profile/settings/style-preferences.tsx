import { CaretLeftIcon } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import {
  getCurrentUserQueryKey,
  replaceCurrentUserStylePreferencesMutation,
} from "@/api/generated/@tanstack/react-query.gen";
import type { CurrentUserResponse, StylePreferences } from "@/api/generated/types.gen";
import {
  Box,
  Button,
  Checkbox,
  ErrorState,
  ImageOptionCard,
  Link,
  Spinner,
  Text,
} from "@/design-system";
import { currentUserQuery } from "@/features/account/account";
import {
  fitFields,
  includeOnePiecesLabel,
  questions,
  togglePreference,
  type PreferenceField,
  type PreferenceValue,
} from "@/features/style-preferences/style-preferences";

export const Route = createFileRoute(
  "/_signedIn/_onboarded/_nav/profile/settings/style-preferences",
)({
  component: StylePreferencesPage,
});

function savedPreferences(user: CurrentUserResponse): StylePreferences {
  // The route guard sends users without preferences to onboarding, so this only happens if the
  // row changed after the account status was cached.
  if (user.style_preferences === undefined) {
    throw new Error("no style preferences are saved yet");
  }

  return user.style_preferences;
}

function StylePreferencesPage() {
  const preferencesQuery = useQuery({ ...currentUserQuery(), select: savedPreferences });

  if (preferencesQuery.isPending) {
    return <Spinner />;
  }

  // Checked rather than isError, so a failed background refetch keeps the preferences on screen.
  if (preferencesQuery.data === undefined) {
    return (
      <ErrorState
        message="Couldn't load your style preferences."
        onRetry={() => void preferencesQuery.refetch()}
      />
    );
  }

  return <StylePreferencesEditor saved={preferencesQuery.data} />;
}

type StylePreferencesEditorProps = {
  saved: StylePreferences;
};

function StylePreferencesEditor({ saved }: StylePreferencesEditorProps) {
  const queryClient = useQueryClient();

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(saved);

  const saveMutation = useMutation({
    ...replaceCurrentUserStylePreferencesMutation(),
    onSuccess: (user) => {
      queryClient.setQueryData(getCurrentUserQueryKey(), user);
      setEditing(false);
    },
  });

  const saving = saveMutation.isPending;

  function toggle(field: PreferenceField, value: PreferenceValue, pressed: boolean) {
    setDraft((current) => togglePreference(current, field, value, pressed));
  }

  function startEditing() {
    setDraft(saved);
    setEditing(true);
  }

  function cancel() {
    setEditing(false);
    saveMutation.reset();
  }

  const displayedPreferences = editing ? draft : saved;

  return (
    <>
      <Box className="mb-lg flex items-center justify-between gap-md">
        <Box className="flex items-center gap-md">
          <Link
            to="/profile/settings"
            aria-label="Back to settings"
            variant="ghost"
            size="sm"
            leadingIcon={CaretLeftIcon}
          />
          <Text variant="heading">Style Preferences</Text>
        </Box>
        {!editing && <Button label="Edit" variant="secondary" size="sm" onClick={startEditing} />}
      </Box>
      <Box className="flex flex-col gap-lg">
        <Box className="flex flex-col gap-md border p-lg">
          <PreferenceRow
            field="style"
            preferences={displayedPreferences}
            editing={editing}
            saving={saving}
            onToggle={toggle}
          />
        </Box>
        <Box className="flex flex-col gap-md border p-lg">
          <Text variant="subheading">Fit Preferences</Text>
          {fitFields.map((field) => (
            <PreferenceRow
              key={field}
              field={field}
              preferences={displayedPreferences}
              editing={editing}
              saving={saving}
              onToggle={toggle}
            />
          ))}
          <Checkbox
            label={includeOnePiecesLabel}
            checked={displayedPreferences.include_one_pieces}
            onCheckedChange={(checked) =>
              setDraft((current) => ({ ...current, include_one_pieces: checked }))
            }
            disabled={!editing || saving}
          />
        </Box>
      </Box>
      {editing && (
        <Box className="sticky bottom-0 mt-lg flex items-center justify-end gap-xs border-t bg-background py-md">
          {saveMutation.isError && (
            <Text variant="body" className="mr-auto text-error">
              Couldn't save your preferences. Try again.
            </Text>
          )}
          <Button label="Cancel" variant="secondary" size="sm" disabled={saving} onClick={cancel} />
          <Button
            label="Save"
            size="sm"
            loading={saving}
            loadingLabel="Saving…"
            onClick={() => saveMutation.mutate({ body: draft })}
          />
        </Box>
      )}
    </>
  );
}

type PreferenceRowProps = {
  field: PreferenceField;
  preferences: StylePreferences;
  editing: boolean;
  saving: boolean;
  onToggle: (field: PreferenceField, value: PreferenceValue, pressed: boolean) => void;
};

function PreferenceRow({ field, preferences, editing, saving, onToggle }: PreferenceRowProps) {
  const { name, options } = questions[field];
  const picked: readonly PreferenceValue[] = preferences[field];

  const shownOptions = editing
    ? options
    : options.filter((option) => picked.includes(option.value));

  return (
    <Box className="flex flex-col gap-xs">
      <Text variant="body">{name}</Text>
      {shownOptions.length === 0 && (
        <Text variant="body" className="text-secondary">
          No preference
        </Text>
      )}
      <Box className="flex flex-wrap gap-md">
        {shownOptions.map((option) => (
          <ImageOptionCard
            key={option.value}
            label={option.label}
            src={option.image}
            pressed={picked.includes(option.value)}
            onPressedChange={(pressed) => onToggle(field, option.value, pressed)}
            size="sm"
            selection="multi"
            fit={field === "style" ? "cover" : "contain"}
            disabled={!editing || saving}
          />
        ))}
      </Box>
    </Box>
  );
}
