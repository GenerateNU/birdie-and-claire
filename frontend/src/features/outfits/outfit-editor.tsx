import { QuestionIcon } from "@phosphor-icons/react";
import type { UseQueryResult } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";

import type { ErrorModel, OutfitResponse } from "@/api/generated/types.gen";

import {
  Box,
  Button,
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  ScreenTransition,
  Skeleton,
  Text,
  useToast,
} from "@/design-system";
import { useEditorSelection } from "@/features/outfits/editor-selection";
import { EditorTour } from "@/features/outfits/editor-tour";
import { OutfitCanvas } from "@/features/outfits/outfit-canvas";
import { useOutfitDraft } from "@/features/outfits/outfit-draft";
import { cardFor, type Product } from "@/features/outfits/outfit-items";
import { isOutfitNotFound } from "@/features/outfits/outfit-query";
import { OutfitSlotsPanel } from "@/features/outfits/outfit-slots-panel";
import { SaveOutfitDialog, type SaveOutfitValues } from "@/features/outfits/save-outfit-dialog";
import { SlotPicker } from "@/features/outfits/slot-picker";
import { UndoRedoControls } from "@/features/outfits/undo-redo-controls";
import { useCanvasHint } from "@/features/outfits/use-canvas-hint";
import { useEditorTour } from "@/features/outfits/use-editor-tour";
import { useLeaveGuard } from "@/features/outfits/use-leave-guard";

/** What the editor hands its caller to save. */
export type OutfitEditorSave = {
  values: SaveOutfitValues;
  productIds: string[];
  productsChanged: boolean;
};

type OutfitEditorProps = {
  /** MUST keep the same reference until the outfit changes: a new array starts the draft over. */
  initialProducts: Product[];
  /** What the save dialog starts with. */
  details: { name: string; description: string; tags: string[] };
  /** Disables Confirm until the pieces or details differ from where they started, so a copy of a
   * base outfit isn't saved unchanged. */
  requireChanges: boolean;
  /** The outfit to ask for suggestions, or null for a draft with no saved outfit behind it. */
  suggestionsOutfitId: string | null;
  saving: boolean;
  /** Saves the outfit, then calls `onSaved` with its id. Failures are the caller's to report. */
  onSave: (save: OutfitEditorSave, onSaved: (outfitId: string) => void) => void;
};

type EditorFrameProps = {
  onSave: () => void;
  saveDisabled: boolean;
  children: ReactNode;
};

/** Builds an outfit on the canvas, one slot at a time, and saves it. */
export function OutfitEditor({
  initialProducts,
  details,
  requireChanges,
  suggestionsOutfitId,
  saving,
  onSave,
}: OutfitEditorProps) {
  const navigate = useNavigate();
  const toast = useToast();

  const draft = useOutfitDraft({ products: initialProducts });
  const selection = useEditorSelection(draft.items, draft.shownItems);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  // Save in the leave dialog opens the save dialog once the leave dialog has faded out, so the two
  // scrims don't stack.
  const [saveAfterLeaveDialog, setSaveAfterLeaveDialog] = useState(false);
  const leave = useLeaveGuard(draft.isDirty);
  const savedRef = useRef(false);
  const tour = useEditorTour();

  const canvasHint = useCanvasHint(draft.shownItems.length > 0);
  const { canUndo, canRedo, undo, redo } = draft;

  // Cmd or Ctrl Z undoes and Shift redoes, as in other editors. Typing in a field keeps the
  // field's own undo.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z") {
        return;
      }

      if (event.target instanceof HTMLElement && event.target.closest("input, textarea")) {
        return;
      }

      event.preventDefault();

      if (event.shiftKey) {
        if (canRedo) {
          redo();
        }

        return;
      }

      if (canUndo) {
        undo();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canRedo, canUndo, redo, undo]);
  const shownOriginIds = new Set(draft.shownItems.map((item) => item.original.id));

  function save(values: SaveOutfitValues) {
    onSave(
      {
        values,
        productIds: draft.items.map((item) => item.product.id),
        productsChanged: draft.isDirty,
      },
      (outfitId) => {
        // A save with nothing to send finishes before Confirm can disable, so a double click
        // lands here twice.
        if (savedRef.current) {
          return;
        }

        savedRef.current = true;
        // The draft resets only on the next render, so the guard still sees unsaved edits here,
        // and a navigation held during the save is answered with stay before the move below.
        leave.allowLeaving();
        leave.stay();
        toast.show({ message: "Outfit Saved!", variant: "success" });
        void navigate({ to: "/outfits/$outfitId", params: { outfitId }, replace: true });
      },
    );
  }

  // A pick selects the piece too, but only a selection the user makes, on the canvas or with Swap,
  // shows they found what the hint teaches. A hidden piece can't be selected, so Swap on one doesn't.
  function selectPiece(originId: string | null) {
    selection.select(originId);

    if (originId !== null && shownOriginIds.has(originId)) {
      canvasHint.markSeen();
    }
  }

  function highlightPiece(originId: string | null) {
    selection.highlight(originId);

    if (originId !== null && shownOriginIds.has(originId)) {
      canvasHint.markSeen();
    }
  }

  function pick(product: Product) {
    const panel = selection.panel;

    if (panel === null) {
      return;
    }

    if ("card" in panel) {
      draft.add(product);
      // The added product is its spot's original, so selecting it moves the panel onto that spot
      // and the next pick swaps it instead of adding another.
      selection.select(product.id);

      return;
    }

    draft.swap(panel.originId, product);
    selection.select(panel.originId);
  }

  // The picker stays open on the emptied card, so the user can pick something else for it.
  function unpick(originId: string) {
    const removed = draft.items.find((item) => item.original.id === originId);

    if (removed === undefined) {
      return;
    }

    draft.remove(originId);
    selection.openCard(cardFor(removed.original));
  }

  // Disabled while saving, so a navigation held mid-save can't leave or open a second save.
  const leaveDialogActions: ComponentProps<typeof Modal>["actions"] = [
    { label: "Discard edits", variant: "ghost", onClick: leave.exit, disabled: saving },
    {
      label: "Save",
      variant: "primary",
      onClick: () => {
        leave.stay();
        setSaveAfterLeaveDialog(true);
      },
      disabled: saving || draft.items.length === 0,
    },
  ];

  return (
    <EditorFrame
      onSave={() => setSaveDialogOpen(true)}
      // The API needs at least one product in an outfit.
      saveDisabled={draft.items.length === 0}
    >
      {/* Side by side from lg up. Narrower than that, the panel would squeeze the canvas to
          nothing, so the panels stack. */}
      {/* Inert while saving: edits made after the body is sent would be lost when it resets. It dims
          too, so the canvas doesn't look like it stopped responding. */}
      <main
        inert={saving}
        className={`flex min-h-0 flex-1 flex-col motion-safe:transition-opacity lg:flex-row ${saving ? "opacity-disabled" : ""}`}
      >
        <Box className="min-h-0 min-w-0 flex-1">
          <OutfitCanvas
            products={draft.shownItems.map((item) => item.product)}
            editing={{
              originIdByProductId: new Map(
                draft.shownItems.map((item) => [item.product.id, item.original.id]),
              ),
              hiddenProducts: draft.hiddenItems.map((item) => item.product),
              selectedOriginId: selection.selectedOriginId,
              onSelect: selectPiece,
              onRemove: draft.remove,
            }}
          >
            <Button
              label="Help"
              variant="ghost"
              size="sm"
              leadingIcon={QuestionIcon}
              onClick={tour.show}
              className="absolute left-md top-md z-10"
            />
            {canvasHint.visible && (
              <Text
                variant="caption"
                className="pointer-events-none absolute bottom-lg left-1/2 z-10 -translate-x-1/2 animate-fade-in text-secondary"
              >
                Select a piece to swap or remove it
              </Text>
            )}
            <Box className="absolute right-md top-md z-10">
              <UndoRedoControls
                canUndo={draft.canUndo}
                canRedo={draft.canRedo}
                onUndo={draft.undo}
                onRedo={draft.redo}
              />
            </Box>
          </OutfitCanvas>
        </Box>
        <Box className="h-1/2 overflow-y-auto border-t px-md py-lg md:px-xl lg:h-auto lg:w-editor-panel lg:shrink-0 lg:border-l lg:border-t-0">
          {/* The slot cards and the picker crossfade as the panel switches between them. */}
          <ScreenTransition
            screenKey={selection.panel === null ? "slots" : "picker"}
            className="lg:h-full"
          >
            <EditorPanel
              draft={draft}
              selection={selection}
              onSelectPiece={selectPiece}
              onHighlightPiece={highlightPiece}
              suggestionsOutfitId={suggestionsOutfitId}
              onPick={pick}
              onRemove={unpick}
            />
          </ScreenTransition>
        </Box>
      </main>
      <SaveOutfitDialog
        open={saveDialogOpen}
        savedName={details.name}
        savedDescription={details.description}
        savedTags={details.tags}
        productsChanged={draft.isDirty}
        requireChanges={requireChanges}
        saving={saving}
        onCancel={() => setSaveDialogOpen(false)}
        onSave={save}
      />
      <Modal
        open={leave.blocked}
        onClose={leave.stay}
        onClosed={() => {
          if (saveAfterLeaveDialog) {
            setSaveAfterLeaveDialog(false);
            setSaveDialogOpen(true);
          }
        }}
        title="You have unsaved outfit edits"
        message="Save your edits before leaving."
        actions={leaveDialogActions}
      />
      <EditorTour open={tour.open} onClose={tour.close} />
    </EditorFrame>
  );
}

type EditorPanelProps = {
  draft: ReturnType<typeof useOutfitDraft>;
  selection: ReturnType<typeof useEditorSelection>;
  onSelectPiece: (originId: string | null) => void;
  onHighlightPiece: (originId: string | null) => void;
  suggestionsOutfitId: string | null;
  onPick: (product: Product) => void;
  onRemove: (originId: string) => void;
};

/** The slot cards, or the picker for the slot or spot being edited. */
function EditorPanel({
  draft,
  selection,
  onSelectPiece,
  onHighlightPiece,
  suggestionsOutfitId,
  onPick,
  onRemove,
}: EditorPanelProps) {
  const { panel } = selection;

  if (panel === null) {
    return (
      <OutfitSlotsPanel
        items={draft.items}
        selectedOriginId={selection.selectedOriginId}
        onAdd={selection.openCard}
        onSwap={onSelectPiece}
        onHighlight={onHighlightPiece}
        onHiddenChange={draft.setHidden}
      />
    );
  }

  const pickerProps = {
    suggestionsOutfitId,
    onPick,
    onRemove,
    onBack: () => selection.select(null),
  };

  if ("card" in panel) {
    return (
      <SlotPicker
        // Keyed by card, so a new card starts on its default tab, and filling an empty card moves
        // the picker onto the new spot without jumping tabs.
        key={panel.card}
        card={panel.card}
        spot={null}
        takenProductIds={new Set(draft.items.map((item) => item.product.id))}
        {...pickerProps}
      />
    );
  }

  const current = draft.items.find((item) => item.original.id === panel.originId);

  // The selection hook drops a spot once it leaves the draft.
  if (current === undefined) {
    throw new Error(`editor panel: no spot ${panel.originId} in the draft`);
  }

  return (
    <SlotPicker
      // The original's card, so the picker holds still if a swap lands on another card's type.
      key={cardFor(current.original)}
      card={cardFor(current.original)}
      spot={{ original: current.original, currentProductId: current.product.id }}
      takenProductIds={
        new Set(draft.items.filter((item) => item !== current).map((item) => item.product.id))
      }
      {...pickerProps}
    />
  );
}

// Save stays disabled until the outfit has loaded, so the frames around the other states pass this.
function ignoreSave() {}

/** The editor's frame while an outfit it opens is loading, missing, or failed to load, or null once
 * the outfit is there. */
export function editorLoadState(
  query: UseQueryResult<OutfitResponse, ErrorModel>,
): ReactElement | null {
  if (query.isPending) {
    return (
      <EditorFrame onSave={ignoreSave} saveDisabled>
        <EditorLoading />
      </EditorFrame>
    );
  }

  if (isOutfitNotFound(query.error)) {
    return (
      <EditorFrame onSave={ignoreSave} saveDisabled>
        <EmptyState title="Outfit not found" className="px-lg" />
      </EditorFrame>
    );
  }

  // Checked rather than isError, so a failed background refetch keeps the outfit on screen.
  if (query.data === undefined) {
    return (
      <EditorFrame onSave={ignoreSave} saveDisabled>
        <ErrorState
          message="Couldn't load this outfit."
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
          className="p-lg"
        />
      </EditorFrame>
    );
  }

  return null;
}

/** The editor's canvas and slot panel as placeholders, in the editor's own layout. */
function EditorLoading() {
  return (
    <Box
      role="status"
      aria-label="Loading the outfit"
      className="flex min-h-0 flex-1 flex-col lg:flex-row"
    >
      <Skeleton className="min-h-0 flex-1" />
      <Box className="grid h-1/2 grid-cols-1 content-start gap-md border-t px-md py-lg sm:grid-cols-2 md:px-xl lg:h-auto lg:w-editor-panel lg:shrink-0 lg:border-l lg:border-t-0">
        {[0, 1, 2, 3, 4, 5].map((slot) => (
          <Skeleton key={slot} className="h-outfit-slot-empty w-outfit-slot max-w-full" />
        ))}
      </Box>
    </Box>
  );
}

/** Fills the window, so the panels under the header take the height that's left. */
export function EditorFrame({ onSave, saveDisabled, children }: EditorFrameProps) {
  return (
    <Box className="flex h-dvh animate-fade-in flex-col">
      <PageHeader
        title="Edit Outfit"
        logoTo="/"
        actions={<Button label="Save outfit" onClick={onSave} disabled={saveDisabled} />}
      />
      {children}
    </Box>
  );
}
