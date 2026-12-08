import { Dialog } from "@base-ui/react/dialog";
import { TShirtIcon, UserIcon, XIcon } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";

import {
  getCurrentUserQueryKey,
  replaceCurrentUserStylePreferencesMutation,
} from "@/api/generated/@tanstack/react-query.gen";
import type { CurrentUserResponse, StylePreferences } from "@/api/generated/types.gen";
import {
  Box,
  Button,
  Divider,
  ErrorState,
  IconButton,
  Modal,
  modalFadeClasses,
  NavItem,
  Scrim,
  Spinner,
  TextButton,
  useToast,
} from "@/design-system";
import { currentUserQuery, signOut } from "@/features/account/account";
import {
  PreferenceCategories,
  PreferenceOptions,
  categoryWording,
} from "@/features/style-preferences/style-preference-settings";
import {
  draftFromPreferences,
  noPreferences,
  preferencesFromDraft,
  questions,
  samePreferences,
  togglePreference,
  type PreferenceField,
} from "@/features/style-preferences/style-preferences";

const MotionBox = motion.create(Box);

type SettingsPage = "your-info" | "style-preferences";

/** Where the user is headed when they leave the open page. */
type Destination = SettingsPage | "closed";

// The Playground prototype's page change: a 10px rise for a page, an 18px slide in from the right
// for a style preference's options, and the title rising a little faster.
const pageEnter = { duration: 0.36, ease: [0.2, 0.7, 0.2, 1] } as const;

const titleEnter = { duration: 0.32, ease: [0.2, 0.7, 0.2, 1] } as const;

function savedPreferences(user: CurrentUserResponse): StylePreferences {
  // The route guard sends users without preferences to onboarding, so this only happens if the
  // row changed after the account status was cached.
  if (user.style_preferences === undefined) {
    throw new Error("no style preferences are saved yet");
  }

  return user.style_preferences;
}

/** Your info and style preferences, over whatever page is open. Mount it only while it shows. */
export function SettingsModal({ onClose }: { onClose: () => void }) {
  // Home is outside /_signedIn, so this reads whichever route is open. Both give the email.
  const email = useRouteContext({ strict: false, select: (context) => context.email });
  const queryClient = useQueryClient();
  const toast = useToast();
  const preferencesQuery = useQuery({ ...currentUserQuery(), select: savedPreferences });
  const [page, setPage] = useState<SettingsPage>("your-info");
  const [editingField, setEditingField] = useState<PreferenceField | null>(null);
  const [draft, setDraft] = useState(noPreferences);
  const [pendingDestination, setPendingDestination] = useState<Destination | null>(null);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  const saveMutation = useMutation({
    ...replaceCurrentUserStylePreferencesMutation(),
    onSuccess: (user) => queryClient.setQueryData(getCurrentUserQueryKey(), user),
    onError: () =>
      toast.show({ message: "Couldn't save your preferences. Try again.", variant: "error" }),
  });

  const saving = saveMutation.isPending;
  const saved = preferencesQuery.data;

  const unsaved =
    editingField !== null &&
    saved !== undefined &&
    !samePreferences(preferencesFromDraft(draft, false), saved);

  function startEditing(field: PreferenceField, preferences: StylePreferences) {
    setDraft(draftFromPreferences(preferences));
    setEditingField(field);
  }

  function leaveTo(destination: Destination) {
    setEditingField(null);
    setPendingDestination(null);

    if (destination === "closed") {
      onClose();

      return;
    }

    setPage(destination);
  }

  // Every way out of a style preference's options asks first when its picks aren't saved: back,
  // Cancel, the nav, the close button, Esc, and a click outside.
  function requestLeave(destination: Destination) {
    if (saving) {
      return;
    }

    if (unsaved) {
      setPendingDestination(destination);

      return;
    }

    leaveTo(destination);
  }

  function saveAndLeaveTo(destination: Destination) {
    saveMutation.mutate(
      { body: preferencesFromDraft(draft, false) },
      { onSuccess: () => leaveTo(destination) },
    );
  }

  // Unchanged picks have nothing to send.
  function savePicks() {
    if (!unsaved) {
      leaveTo("style-preferences");

      return;
    }

    saveAndLeaveTo("style-preferences");
  }

  const frame = {
    onNavigate: requestLeave,
    onClose: () => requestLeave("closed"),
    busy: saving,
  };

  const done = <Button label="Done" onClick={() => requestLeave("closed")} />;

  function renderCategories(): ReactNode {
    if (preferencesQuery.isPending) {
      return <Spinner />;
    }

    // Checked rather than isError, so a failed background refetch keeps the preferences on screen.
    if (saved === undefined) {
      return (
        <ErrorState
          message="Couldn't load your style preferences."
          onRetry={() => void preferencesQuery.refetch()}
        />
      );
    }

    return (
      <PreferenceCategories
        picks={draftFromPreferences(saved)}
        onEdit={(field) => startEditing(field, saved)}
      />
    );
  }

  function renderPage(): ReactNode {
    if (page === "your-info") {
      return (
        <SettingsFrame {...frame} page="your-info" title="Your info" actions={done}>
          <Box className="flex min-w-0 flex-col gap-xxs break-words">
            <Box className="text-heading-s">Email</Box>
            <Box className="text-body-l text-secondary">{email}</Box>
          </Box>
          <Divider />
          <Box className="flex items-center justify-between gap-md">
            <Box className="text-heading-s">Sign out</Box>
            <Button
              label="Sign out"
              variant="destructive"
              size="sm"
              onClick={() => setConfirmingSignOut(true)}
            />
          </Box>
        </SettingsFrame>
      );
    }

    if (editingField === null) {
      return (
        <SettingsFrame {...frame} page="style-preferences" title="Style preferences" actions={done}>
          {renderCategories()}
        </SettingsFrame>
      );
    }

    const category = categoryWording[editingField];
    const pickedCount = draft[editingField].length;

    return (
      <SettingsFrame
        {...frame}
        page="style-preferences"
        title={category.title}
        onBack={() => requestLeave("style-preferences")}
        status={
          <>
            <Box role="status" className="text-label-l-strong">
              {pickedCount} of {questions[editingField].options.length} selected
            </Box>
            <Button
              label="Clear all"
              variant="ghost"
              onClick={() => setDraft((current) => ({ ...current, [editingField]: [] }))}
              disabled={saving || pickedCount === 0}
            />
          </>
        }
        actions={
          <>
            <Button
              label="Cancel"
              variant="secondary"
              onClick={() => requestLeave("style-preferences")}
              disabled={saving}
            />
            <Button
              label={`Save ${category.title.toLowerCase()}`}
              loadingLabel="Saving…"
              loading={saving}
              onClick={savePicks}
            />
          </>
        }
      >
        <PreferenceOptions
          field={editingField}
          picks={draft[editingField]}
          onPickedChange={(value, picked) =>
            setDraft((current) => togglePreference(current, editingField, value, picked))
          }
          disabled={saving}
        />
      </SettingsFrame>
    );
  }

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) {
          requestLeave("closed");
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop render={<Scrim className={`fixed inset-0 ${modalFadeClasses}`} />} />
        <Dialog.Popup
          // Keeps the modal inside a short or narrow window, where its content scrolls.
          className={`fixed left-1/2 top-1/2 flex h-settings-modal max-h-[calc(100vh-theme(spacing.md)*2)] w-modal-lg max-w-[calc(100vw-theme(spacing.md)*2)] -translate-x-1/2 -translate-y-1/2 flex-col bg-card text-primary shadow-modal outline-none ${modalFadeClasses}`}
        >
          {renderPage()}
          {/* Inside the settings popup, so these open as nested dialogs over it. */}
          {editingField !== null && pendingDestination !== null && (
            <Modal
              open
              onClose={() => setPendingDestination(null)}
              title="Save your changes?"
              message={`You changed your ${categoryWording[editingField].noun} selections. Save them before leaving, or discard to keep your previous picks.`}
              dismissible
              busy={saving}
              actions={[
                {
                  label: "Discard",
                  variant: "secondary",
                  onClick: () => leaveTo(pendingDestination),
                  disabled: saving,
                },
                {
                  label: "Save",
                  variant: "primary",
                  onClick: () => saveAndLeaveTo(pendingDestination),
                  loading: saving,
                },
              ]}
            />
          )}
          <Modal
            open={confirmingSignOut}
            onClose={() => setConfirmingSignOut(false)}
            title="Are you sure you want to sign out?"
            message="You will need to sign back in after signing out."
            dismissible
            actions={[
              { label: "Cancel", variant: "ghost", onClick: () => setConfirmingSignOut(false) },
              { label: "Sign out", variant: "destructive", onClick: () => void signOut() },
            ]}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type SettingsFrameProps = {
  page: SettingsPage;
  title: string;
  /** Links back to Style preferences from the breadcrumb, for a style preference's options. */
  onBack?: () => void;
  onNavigate: (page: SettingsPage) => void;
  onClose: () => void;
  busy: boolean;
  /** Figma's Status frame, at the left of the footer. */
  status?: ReactNode;
  actions: ReactNode;
  children: ReactNode;
};

/** The header, the nav, a scrolling content area, and the footer of one settings page. */
function SettingsFrame({
  page,
  title,
  onBack,
  onNavigate,
  onClose,
  busy,
  status,
  actions,
  children,
}: SettingsFrameProps) {
  return (
    <>
      <Box className="flex items-center gap-md border-b px-xl py-lg">
        {/* Only what changes moves: "Settings" stays put, and nothing sits before the title. */}
        <Box className="flex min-w-0 flex-1 flex-col gap-xs break-words">
          <Box className="flex flex-wrap items-baseline gap-x-sm text-label-m uppercase text-secondary">
            Settings
            <AnimatePresence initial={false}>
              {onBack && (
                <MotionBox
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={titleEnter}
                  className="flex items-baseline gap-x-sm"
                >
                  <Box aria-hidden="true">/</Box>
                  <TextButton
                    label="Style preferences"
                    accessibleLabel="Back to Style preferences"
                    typography="label-m"
                    className="uppercase"
                    onClick={onBack}
                    disabled={busy}
                  />
                </MotionBox>
              )}
            </AnimatePresence>
          </Box>
          {/* Keyed by title, which names the page, so each page's title rises in. */}
          <MotionBox
            key={title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={titleEnter}
          >
            <Dialog.Title className="font-serif text-heading-m">{title}</Dialog.Title>
          </MotionBox>
        </Box>
        <IconButton
          icon={XIcon}
          label="Close settings"
          variant="ghost"
          onClick={onClose}
          disabled={busy}
        />
      </Box>
      <Box className="flex min-h-0 flex-1 flex-col max-sm:overflow-y-auto sm:flex-row">
        <nav
          aria-label="Settings"
          className="flex shrink-0 flex-col gap-xxs border-b px-md py-lg sm:w-settings-nav sm:border-b-0 sm:border-r"
        >
          <Box className="pb-xs pl-sm text-label-m uppercase text-secondary">Account</Box>
          <NavItem
            level="settings"
            icon={UserIcon}
            label="Your info"
            active={page === "your-info"}
            onClick={() => onNavigate("your-info")}
          />
          <NavItem
            level="settings"
            icon={TShirtIcon}
            label="Style preferences"
            active={page === "style-preferences"}
            onClick={() => onNavigate("style-preferences")}
          />
        </nav>
        {/* Keyed like the title, so a new page starts at the top. */}
        <MotionBox
          key={title}
          initial={onBack === undefined ? { opacity: 0, y: 10 } : { opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={pageEnter}
          className="flex min-w-0 flex-1 flex-col gap-lg p-xl max-sm:shrink-0 sm:overflow-y-auto"
        >
          {children}
        </MotionBox>
      </Box>
      <Box className="flex flex-wrap items-center gap-md border-t px-xl py-settings-footer">
        {status}
        <Box className="ml-auto flex items-center gap-sm">{actions}</Box>
      </Box>
    </>
  );
}
