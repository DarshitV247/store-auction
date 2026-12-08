"use client";

import { useState } from "react";
import { FormMessage, PrimaryButton, UnderlineField } from "@/components/auth/AuthUI";
import { resendVerification } from "@/lib/api/auth";
import { validateEmailOnly } from "@/lib/validation/authSchemas";

interface ResendVerificationFormProps {
  initialEmail?: string;
}

export function ResendVerificationForm({ initialEmail = "" }: ResendVerificationFormProps) {
  const [email, setEmail] = useState(initialEmail);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const error = validateEmailOnly(email);
    setFieldError(error);
    if (error) return;

    setIsSubmitting(true);
    try {
      await resendVerification(email);
      setSent(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (sent) {
    return (
      <FormMessage
        tone="success"
        message={`If an account exists for ${email}, a new verification link is on its way.`}
      />
    );
  }

  return (
    <form className="flex flex-col gap-5 border-t border-neutral-300/70 pt-6" onSubmit={handleSubmit} noValidate>
      <UnderlineField
        id="resend-email"
        label="Get a new verification link"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        error={fieldError}
        onChange={(event) => setEmail(event.target.value)}
      />
      <PrimaryButton isLoading={isSubmitting}>Resend verification email</PrimaryButton>
    </form>
  );
}
