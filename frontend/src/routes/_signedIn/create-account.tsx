import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { createCurrentUserMutation } from "@/api/generated/@tanstack/react-query.gen";
import type { ErrorModel } from "@/api/generated/types.gen";
import { zCreateUserInputBody } from "@/api/generated/zod.gen";
import { Button, Form, Text, TextButton, TextField } from "@/design-system";
import {
  AccountError,
  FIRST_NAME_ERROR,
  requireAccountStatus,
  signOut,
} from "@/features/account/account";
import { AuthHeading, AuthRise, AuthScreen } from "@/features/auth/auth-screen";

export const Route = createFileRoute("/_signedIn/create-account")({
  beforeLoad: ({ context }) => requireAccountStatus(context, ["none"]),
  errorComponent: AccountError,
  component: CreateAccount,
});

// Has to stay a full page load. The cached "none" status never expires, so a router navigation
// would send the user straight back here.
function finishAccountCreation() {
  window.location.assign("/onboarding");
}

// 409: the account already exists, which is where this page was headed anyway.
function alreadyCreated(error: ErrorModel | null) {
  return error?.status === 409;
}

// TanStack Form wants the schema's input to match its values, and the last name field always holds
// a string.
const createAccountSchema = zCreateUserInputBody.required({ last_name: true });

function CreateAccount() {
  const createMutation = useMutation({
    ...createCurrentUserMutation(),
    onSuccess: finishAccountCreation,
    onError: (error) => {
      if (alreadyCreated(error)) {
        finishAccountCreation();
      }
    },
  });

  const form = useForm({
    defaultValues: { first_name: "", last_name: "" },
    validators: { onSubmit: createAccountSchema },
    onSubmit: ({ value }) => createMutation.mutate({ body: value }),
  });

  const headingHome = createMutation.isSuccess || alreadyCreated(createMutation.error);
  // Stays on while the reload starts.
  const busy = createMutation.isPending || headingHome;

  return (
    <AuthScreen step="create-account" cardWidth="form">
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
                error={field.state.meta.isValid ? undefined : FIRST_NAME_ERROR}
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
              />
            </AuthRise>
          )}
        </form.Field>
        {createMutation.isError && !headingHome && (
          <Text variant="body" className="w-full text-error">
            Couldn't create your account. Try again.
          </Text>
        )}
        <AuthRise index={3} className="flex w-full flex-col">
          <Button
            label="Create account"
            type="submit"
            className="w-full"
            loading={busy}
            loadingLabel="Creating…"
          />
        </AuthRise>
        <AuthRise index={4}>
          <TextButton
            label="Sign out"
            leadingIcon={ArrowLeftIcon}
            onClick={() => void signOut()}
            disabled={busy}
          />
        </AuthRise>
      </Form>
    </AuthScreen>
  );
}
