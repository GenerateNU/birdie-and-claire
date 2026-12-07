import { useForm } from "@tanstack/react-form";
import type { ComponentProps } from "react";
import { z } from "zod";

import { zCreateCollectionInputBody } from "@/api/generated/zod.gen";
import { Form, Modal, TextArea, TextField } from "@/design-system";

/** A collection's name as a form field: required once trimmed, within the API's limits. */
export const collectionNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a name")
  .pipe(zCreateCollectionInputBody.shape.name);

// The body's description is optional because a request can leave it out; the form always sends one.
const collectionSchema = z.object({
  name: collectionNameSchema,
  description: z.string().trim().pipe(zCreateCollectionInputBody.shape.description.unwrap()),
});

export type CollectionFormValues = z.infer<typeof collectionSchema>;

// Typed limits, so the field stops at what the API accepts rather than failing on submit.
const NAME_MAX_LENGTH = zCreateCollectionInputBody.shape.name.maxLength ?? undefined;

const DESCRIPTION_MAX_LENGTH =
  zCreateCollectionInputBody.shape.description.unwrap().maxLength ?? undefined;

type CollectionFormDialogProps = {
  open: boolean;
  /** Cased as each Figma frame draws it, so New and Edit differ: "New collection", "Edit Collection". */
  title: string;
  submitLabel: string;
  savedName?: string;
  savedDescription?: string;
  saving: boolean;
  onClose: () => void;
  onClosed: () => void;
  /** MUST be called with the trimmed values, once they have passed validation. */
  onSave: (values: CollectionFormValues) => void;
  /** Adds a Delete collection button just before the submit button. */
  onDelete?: () => void;
  /** Whether the delete `onDelete` started is running, which keeps the form from closing. */
  deleting?: boolean;
};

/**
 * Mount it fresh for each opening, through useDialog, so each opening starts from the saved values.
 * There is no Cancel button, as Figma draws it: the close button, Esc, and a click outside close it.
 */
export function CollectionFormDialog({
  open,
  title,
  submitLabel,
  savedName = "",
  savedDescription = "",
  saving,
  onClose,
  onClosed,
  onSave,
  onDelete,
  deleting = false,
}: CollectionFormDialogProps) {
  const form = useForm({
    defaultValues: { name: savedName, description: savedDescription },
    validators: { onSubmit: collectionSchema },
    onSubmit: ({ value }) =>
      onSave({ name: value.name.trim(), description: value.description.trim() }),
  });

  const actions: ComponentProps<typeof Modal>["actions"] = [];

  if (onDelete) {
    actions.push({
      label: "Delete collection",
      variant: "destructive",
      onClick: onDelete,
      disabled: saving,
    });
  }

  actions.push({
    label: submitLabel,
    variant: "primary",
    onClick: () => void form.handleSubmit(),
    loading: saving,
    loadingLabel: "Saving…",
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      onClosed={onClosed}
      title={title}
      dismissible
      busy={saving || deleting}
      actions={actions}
    >
      <Form form={form} className="flex flex-col gap-lg">
        <form.Field name="name">
          {(field) => (
            <TextField
              label="Name"
              maxLength={NAME_MAX_LENGTH}
              // Also stops Enter from submitting a second save.
              disabled={saving}
              value={field.state.value}
              onValueChange={field.handleChange}
              onBlur={field.handleBlur}
              error={field.state.meta.errors.at(0)?.message}
            />
          )}
        </form.Field>
        <form.Field name="description">
          {(field) => (
            <TextArea
              label="Description (optional)"
              placeholder="What makes this collection yours?"
              maxLength={DESCRIPTION_MAX_LENGTH}
              disabled={saving}
              value={field.state.value}
              onValueChange={field.handleChange}
              onBlur={field.handleBlur}
              error={field.state.meta.errors.at(0)?.message}
            />
          )}
        </form.Field>
      </Form>
    </Modal>
  );
}
