import { QuestionIcon, XIcon } from "@phosphor-icons/react";
import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { useRef, useState, type ComponentProps, type ReactNode } from "react";

import { Box, Button, IconButton, Modal, PageHeader, Text, useToast } from "@/design-system";
import { useEditorSelection } from "@/features/outfits/editor-selection";
import { EditorTour } from "@/features/outfits/editor-tour";
import { OutfitCanvas } from "@/features/outfits/outfit-canvas";
import { useOutfitDraft } from "@/features/outfits/outfit-draft";
import {
  CARDS_TAKING_SEVERAL,
  cardFor,
  MAX_PIECES_ON_CARD,
  outfitCard,
  type Product,
} from "@/features/outfits/outfit-items";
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
  closeDisabled?: boolean;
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
  const leave = useLeaveGuard(draft.isDirty);
  const savedRef = useRef(false);
  const tour = useEditorTour();

  const canvasHint = useCanvasHint(draft.shownItems.length > 0);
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
        toast.show({ message: "Outfit Saved!" });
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

    if (!("card" in panel)) {
      draft.swap(panel.originId, product);
      selection.select(panel.originId);

      return;
    }

    // A card that takes several stays open, so the next pick adds another, up to the cap.
    if (CARDS_TAKING_SEVERAL.includes(panel.card)) {
      const onCard = draft.items.filter((item) => cardFor(item.product) === panel.card);

      if (onCard.length >= MAX_PIECES_ON_CARD) {
        toast.show({
          message: `You can add at most ${MAX_PIECES_ON_CARD} ${outfitCard(panel.card).plural}.`,
        });

        return;
      }

      draft.add(product);

      return;
    }

    draft.add(product);
    // The added product is its spot's original, so selecting it moves the panel onto that spot and
    // the next pick swaps it.
    selection.select(product.id);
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
    { label: "Exit", variant: "ghost", onClick: leave.exit, disabled: saving },
    {
      label: "Save",
      variant: "primary",
      onClick: () => {
        leave.stay();
        setSaveDialogOpen(true);
      },
      disabled: saving || draft.items.length === 0,
    },
  ];

  return (
    <EditorFrame
      closeDisabled={saving}
      onSave={() => setSaveDialogOpen(true)}
      // The API needs at least one product in an outfit.
      saveDisabled={draft.items.length === 0}
    >
      {/* Side by side from lg up. Narrower than that, the panel would squeeze the canvas to
          nothing, so the panels stack. */}
      {/* Inert while saving: edits made after the body is sent would be lost when it resets. */}
      <main inert={saving} className="flex min-h-0 flex-1 flex-col lg:flex-row">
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
                className="pointer-events-none absolute bottom-lg left-1/2 z-10 -translate-x-1/2 text-secondary"
              >
                Click a piece to swap or remove it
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
        <Box className="h-2/5 overflow-y-auto border-t px-xl py-lg lg:h-auto lg:w-editor-panel lg:shrink-0 lg:border-l lg:border-t-0">
          <EditorPanel
            draft={draft}
            selection={selection}
            onSelectPiece={selectPiece}
            onHighlightPiece={highlightPiece}
            suggestionsOutfitId={suggestionsOutfitId}
            onPick={pick}
            onRemove={unpick}
          />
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
        dismissible
        busy={saving}
        onClose={leave.stay}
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
    // A card that takes several shows the pieces it already holds checked, beside the ones to add.
    const picked = CARDS_TAKING_SEVERAL.includes(panel.card)
      ? draft.items.filter((item) => cardFor(item.product) === panel.card)
      : [];

    return (
      <SlotPicker
        // Keyed by card, so a new card starts on its default tab, and filling an empty card moves
        // the picker onto the new spot without jumping tabs.
        key={panel.card}
        card={panel.card}
        original={null}
        pickedSpots={new Map(picked.map((item) => [item.product.id, item.original.id]))}
        takenProductIds={
          new Set(
            draft.items.filter((item) => !picked.includes(item)).map((item) => item.product.id),
          )
        }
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
      original={current.original}
      pickedSpots={new Map([[current.product.id, current.original.id]])}
      takenProductIds={
        new Set(draft.items.filter((item) => item !== current).map((item) => item.product.id))
      }
      {...pickerProps}
    />
  );
}

/** Fills the window, so the panels under the header take the height that's left. */
export function EditorFrame({ onSave, saveDisabled, closeDisabled, children }: EditorFrameProps) {
  const router = useRouter();
  const canGoBack = useCanGoBack();

  function close() {
    if (canGoBack) {
      router.history.back();

      return;
    }

    void router.navigate({ to: "/profile/outfits", replace: true });
  }

  return (
    <Box className="flex h-screen flex-col">
      <PageHeader
        title="Edit Outfit"
        leadingAction={
          <IconButton
            icon={XIcon}
            label="Close outfit editor"
            variant="ghost"
            disabled={closeDisabled}
            onClick={close}
          />
        }
        logoTo="/"
        actions={<Button label="Save outfit" onClick={onSave} disabled={saveDisabled} />}
      />
      {children}
    </Box>
  );
}
