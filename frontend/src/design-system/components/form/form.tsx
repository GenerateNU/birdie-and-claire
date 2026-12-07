import { Form as BaseForm } from "@base-ui/react/form";
import { useRef, type ReactNode } from "react";

type FormProps = {
  /** A TanStack Form instance. Submitting runs its validators, then its onSubmit. */
  form: { handleSubmit: () => Promise<void> };
  className?: string;
  children: ReactNode;
};

/** Base UI checks the browser's own constraints before submitting and cancels the submit without a
 * message when one fails. Leave `required` and `type="email"` off the fields and let the zod
 * schema report them. */
export function Form({ form, className, children }: FormProps) {
  // Enter submits even while the submit button shows it is busy, so a second submit is dropped here.
  const submittingRef = useRef(false);

  async function submit() {
    if (submittingRef.current) {
      return;
    }

    submittingRef.current = true;

    try {
      await form.handleSubmit();
    } finally {
      submittingRef.current = false;
    }
  }

  return (
    // onFormSubmit makes Base UI prevent the page reload.
    <BaseForm className={className} onFormSubmit={() => void submit()}>
      {children}
    </BaseForm>
  );
}
