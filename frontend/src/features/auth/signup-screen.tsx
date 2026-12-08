import { useForm, useStore } from "@tanstack/react-form";
import { ArrowLeftIcon, EnvelopeSimpleIcon } from "@phosphor-icons/react";

import type { CreateUserInputBody } from "@/api/generated/types.gen";
import { zCreateUserInputBody } from "@/api/generated/zod.gen";
import { Button, Form, TextButton, TextField } from "@/design-system";
import { FIRST_NAME_ERROR } from "@/features/account/account";
import { AuthHeading, AuthRise } from "@/features/auth/auth-screen";
import { emailSchema } from "@/features/auth/email-schema";

// TanStack Form wants the schema's input to match its values, and the last name field always holds
// a string.
const signupSchema = zCreateUserInputBody
  .required({ last_name: true })
  .extend({ email: emailSchema });

type SignupScreenProps = {
  defaultName: Required<CreateUserInputBody>;
  defaultEmail: string;
  sending: boolean;
  onSubmit: (name: Required<CreateUserInputBody>, email: string) => void;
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
    defaultValues: { ...defaultName, email: defaultEmail },
    validators: { onSubmit: signupSchema },
    // TanStack passes the raw field values, so parse them to send the trimmed email.
    onSubmit: ({ value }) => {
      const { email, ...name } = signupSchema.parse(value);

      onSubmit(name, email);
    },
  });

  const fieldEmpty = useStore(
    form.store,
    (state) => state.values.first_name.trim() === "" || state.values.email.trim() === "",
  );

  return (
    <>
      <AuthHeading title="Create an Account" />
      <Form form={form} className="flex flex-col items-center gap-lg">
        <form.Field name="first_name">
          {(field) => (
            <AuthRise index={1} className="w-full">
              <TextField
                label="First name"
                placeholder="Enter your first name"
                autoComplete="given-name"
                className="w-full"
                // The endpoint caps each name at 100 characters.
                maxLength={100}
                aria-required
                value={field.state.value}
                onValueChange={field.handleChange}
                onBlur={field.handleBlur}
                error={
                  field.state.meta.errors.at(0)?.message ??
                  (field.state.meta.isBlurred && field.state.value.trim() === ""
                    ? FIRST_NAME_ERROR
                    : undefined)
                }
                disabled={sending}
              />
            </AuthRise>
          )}
        </form.Field>
        <form.Field name="last_name">
          {(field) => (
            <AuthRise index={2} className="w-full">
              <TextField
                label="Last name (optional)"
                placeholder="Enter your last name"
                autoComplete="family-name"
                className="w-full"
                maxLength={100}
                value={field.state.value}
                onValueChange={field.handleChange}
                onBlur={field.handleBlur}
                disabled={sending}
              />
            </AuthRise>
          )}
        </form.Field>
        <form.Field name="email">
          {(field) => (
            <AuthRise index={3} className="w-full">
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
            </AuthRise>
          )}
        </form.Field>
        <AuthRise index={4} className="flex w-full flex-col">
          <Button
            label="Sign up"
            type="submit"
            className="w-full"
            loading={sending}
            loadingLabel="Signing up…"
            disabled={fieldEmpty}
          />
        </AuthRise>
        <AuthRise index={5}>
          <TextButton
            label="Back"
            leadingIcon={ArrowLeftIcon}
            onClick={onBack}
            disabled={sending}
          />
        </AuthRise>
      </Form>
    </>
  );
}
