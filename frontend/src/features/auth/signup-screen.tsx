import { useForm, useStore } from "@tanstack/react-form";
import { ArrowLeftIcon, EnvelopeSimpleIcon } from "@phosphor-icons/react";

import { zCreateUserInputBody } from "@/api/generated/zod.gen";
import { Button, Form, TextButton, TextField } from "@/design-system";
import { NAME_ERROR } from "@/features/account/account";
import { AuthScreen } from "@/features/auth/auth-screen";
import { emailSchema } from "@/features/auth/email-schema";

const signupSchema = zCreateUserInputBody.extend({ email: emailSchema });

type SignupScreenProps = {
  defaultName: string;
  defaultEmail: string;
  sending: boolean;
  onSubmit: (name: string, email: string) => void;
  onBack: () => void;
};

export function SignupScreen({
  defaultName,
  defaultEmail,
  sending,
  onSubmit,
  onBack,
}: SignupScreenProps) {
  const form = useForm({
    defaultValues: { name: defaultName, email: defaultEmail },
    validators: { onSubmit: signupSchema },
    // TanStack passes the raw field values, so parse them to send the trimmed email.
    onSubmit: ({ value }) => {
      const { name, email } = signupSchema.parse(value);

      onSubmit(name, email);
    },
  });

  const fieldEmpty = useStore(
    form.store,
    (state) => state.values.name.trim() === "" || state.values.email.trim() === "",
  );

  return (
    <AuthScreen title="Create an Account">
      <Form form={form} className="flex flex-col items-center gap-lg">
        <form.Field name="name">
          {(field) => (
            <TextField
              label="Name"
              placeholder="Enter your name"
              autoComplete="name"
              className="w-full"
              // The endpoint caps name at 100 characters.
              maxLength={100}
              aria-required
              value={field.state.value}
              onValueChange={field.handleChange}
              onBlur={field.handleBlur}
              error={
                field.state.meta.errors.at(0)?.message ??
                (field.state.meta.isBlurred && field.state.value.trim() === ""
                  ? NAME_ERROR
                  : undefined)
              }
              disabled={sending}
            />
          )}
        </form.Field>
        <form.Field name="email">
          {(field) => (
            <TextField
              label="Email"
              inputMode="email"
              placeholder="Enter your email"
              trailingIcon={EnvelopeSimpleIcon}
              autoComplete="email"
              className="w-full"
              aria-required
              value={field.state.value}
              onValueChange={field.handleChange}
              onBlur={field.handleBlur}
              error={field.state.meta.errors.at(0)?.message}
              disabled={sending}
            />
          )}
        </form.Field>
        <Button
          label="Sign up"
          type="submit"
          className="w-full"
          loading={sending}
          loadingLabel="Signing up…"
          disabled={fieldEmpty}
        />
        <TextButton label="Back" leadingIcon={ArrowLeftIcon} onClick={onBack} disabled={sending} />
      </Form>
    </AuthScreen>
  );
}
