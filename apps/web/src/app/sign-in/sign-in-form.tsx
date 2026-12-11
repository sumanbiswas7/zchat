"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from "@zchat/ui";
import { sendSignInCode, signInWithCode } from "../_components/api";
import { SpinnerIcon } from "../_components/icons";

/** Step 1: ask for the email. Step 2: ask for the code that was emailed. */
type Step = { name: "email" } | { name: "code"; email: string };

type SignInFormProps = {
  /** From the email's button: with both, the form signs in straight away. */
  initialEmail?: string;
  initialCode?: string;
  /** Shown instead of the form working, e.g. when the API is down. */
  serverError?: string;
};

const CODE_LENGTH = 4; // keep in step with otpLength in apps/api/src/lib/auth.ts

export function SignInForm({ initialEmail, initialCode, serverError }: SignInFormProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initialEmail ? { name: "code", email: initialEmail } : { name: "email" });
  const [email, setEmail] = useState(initialEmail ?? "");
  const [code, setCode] = useState(initialCode ?? "");
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(serverError);
  const [notice, setNotice] = useState<string | undefined>();
  /** The email's button signs in once on page load; this stops React's dev double-run from trying twice. */
  const triedLinkRef = useRef(false);

  async function verify(forEmail: string, withCode: string) {
    setBusy(true);
    setError(undefined);
    try {
      await signInWithCode(forEmail, withCode);
      router.replace("/");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't sign in. Try again.");
      setBusy(false);
    }
  }

  // Opened from the email's button: sign in straight away.
  useEffect(() => {
    if (triedLinkRef.current || serverError || !initialEmail || !initialCode) return;
    triedLinkRef.current = true;
    void verify(initialEmail, initialCode);
  }, []); // runs once, on page load

  async function sendCode(toEmail: string) {
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      await sendSignInCode(toEmail);
      setStep({ name: "code", email: toEmail });
      setCode("");
      setNotice(`Code sent to ${toEmail}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    }
    setBusy(false);
  }

  function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = email.trim();
    if (trimmed) void sendCode(trimmed);
  }

  function handleCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step.name === "code" && code.length === CODE_LENGTH) void verify(step.email, code);
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <span
          className="mb-2 flex size-8 items-center justify-center rounded-sm bg-linear-to-b from-accent-top to-accent text-sm font-bold text-accent-foreground shadow-raised"
          aria-hidden="true"
        >
          Z
        </span>
        <CardTitle>{step.name === "code" ? "Check your email" : "Sign in to Z-Chat"}</CardTitle>
        <CardDescription>
          {step.name === "code"
            ? `Enter the ${CODE_LENGTH}-digit code we sent to ${step.email}, or click the button in that email.`
            : "Enter your email and we'll send you a sign-in code. New here? The same code creates your account."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {step.name === "email" ? (
          <form className="flex flex-col gap-3" onSubmit={handleEmailSubmit}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                required
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={error ? true : undefined}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={isBusy || Boolean(serverError)}>
              {isBusy && <SpinnerIcon className="animate-spin" />}
              {isBusy ? "Sending…" : "Email me a code"}
            </Button>
          </form>
        ) : (
          <form className="flex flex-col gap-3" onSubmit={handleCodeSubmit}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="code">Sign-in code</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={CODE_LENGTH}
                placeholder="0000"
                className="text-center font-mono text-lg tracking-[0.4em]"
                value={code}
                // Digits only, so a pasted "123 456" still works.
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
                aria-invalid={error ? true : undefined}
              />
            </div>
            {error ? (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            ) : (
              notice && (
                <p role="status" className="text-sm text-muted-foreground">
                  {notice}
                </p>
              )
            )}
            <Button type="submit" className="w-full" disabled={isBusy || code.length !== CODE_LENGTH}>
              {isBusy && <SpinnerIcon className="animate-spin" />}
              {isBusy ? "Signing in…" : "Sign in"}
            </Button>
            <div className="flex items-center justify-between gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={isBusy}
                onClick={() => {
                  setStep({ name: "email" });
                  setError(undefined);
                  setNotice(undefined);
                }}
              >
                Use a different email
              </Button>
              <Button variant="ghost" size="sm" disabled={isBusy} onClick={() => void sendCode(step.email)}>
                Send a new code
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
