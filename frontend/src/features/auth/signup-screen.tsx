import { useForm } from "@tanstack/react-form";
import { ArrowLeftIcon, EnvelopeSimpleIcon } from "@phosphor-icons/react";

import type { CreateUserInputBody } from "@/api/generated/types.gen";
import { zCreateUserInputBody } from "@/api/generated/zod.gen";
import { Button, Form, Text, TextButton, TextField } from "@/design-system";
import { FIRST_NAME_ERROR } from "@/features/account/account";
import { AuthScreen } from "@/features/auth/auth-screen";
import { emailSchema } from "@/features/auth/email-schema";

// TanStack Form wants the schema's input to match its values, and the last name field always holds
// a string.
const signupSchema = zCreateUserInputBody
  .required({ last_name: true })
  .extend({ email: emailSchema });

// The endpoint's cap on each name, so the field stops there rather than failing on submit.
const NAME_MAX_LENGTH = zCreateUserInputBody.shape.first_name.maxLength ?? undefined;

type SignupScreenProps = {
  defaultName: Required<CreateUserInputBody>;
  defaultEmail: string;
  /** Says that the email given at login has no account yet, which is why sign-up showed up. */
  noAccountNotice: boolean;
  sending: boolean;
  onSubmit: (name: Required<CreateUserInputBody>, email: string) => void;
  onBack: () => void;
};

export function SignupScreen({
  defaultName,
  defaultEmail,
  noAccountNotice,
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

  return (
    <AuthScreen title="Create an Account">
      {noAccountNotice && (
        <Text variant="body-m" role="status" className="animate-fade-in text-center">
          There's no account for that email yet. Add your name to create one.
        </Text>
      )}
      <Form form={form} className="flex flex-col items-center gap-lg">
        <form.Field name="first_name">
          {(field) => (
            <TextField
              label="First name"
              placeholder="Enter your first name"
              autoComplete="given-name"
              className="w-full"
              maxLength={NAME_MAX_LENGTH}
              aria-required
              value={field.state.value}
              onValueChange={field.handleChange}
              onBlur={field.handleBlur}
              // The only way this field fails is blank, and the spec's message reads like a
              // pattern, so it always shows FIRST_NAME_ERROR. On blur it waits until something was
              // typed, so tabbing past an empty form doesn't flag it.
              error={
                field.state.meta.errors.length > 0 ||
                (field.state.meta.isDirty &&
                  field.state.meta.isBlurred &&
                  field.state.value.trim() === "")
                  ? FIRST_NAME_ERROR
                  : undefined
              }
              disabled={sending}
            />
          )}
        </form.Field>
        <form.Field name="last_name">
          {(field) => (
            <TextField
              label="Last name (optional)"
              placeholder="Enter your last name"
              autoComplete="family-name"
              className="w-full"
              maxLength={NAME_MAX_LENGTH}
              value={field.state.value}
              onValueChange={field.handleChange}
              onBlur={field.handleBlur}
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
        />
        <TextButton label="Back" leadingIcon={ArrowLeftIcon} onClick={onBack} disabled={sending} />
      </Form>
    </AuthScreen>
  );
}
