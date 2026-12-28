"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth/client";

type Feedback = { type: "success" | "error"; message: string } | null;

function safeRedirectTo(value: string | null | undefined): string {
  if (!value || value.startsWith("//")) return "/account";
  try {
    const target = new URL(value, window.location.origin);
    return target.origin === window.location.origin
      ? `${target.pathname}${target.search}${target.hash}`
      : "/account";
  } catch {
    return "/account";
  }
}

function messageForAuthError(error: unknown, fallback: string): string {
  if (typeof error === "object" && error !== null) {
    const code = "code" in error && typeof error.code === "string" ? error.code.toLowerCase() : "";
    if (code.includes("invalid_credentials") || code.includes("invalid_email_or_password")) {
      return "Email or password is incorrect.";
    }
    if (code.includes("user_already_exists") || code.includes("email_already_exists")) {
      return "An account with this email already exists. Try signing in instead.";
    }
  }
  return fallback;
}

function AuthFeedback({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  return (
    <p className={feedback.type === "error" ? "auth-feedback error" : "auth-feedback success"} role={feedback.type === "error" ? "alert" : "status"}>
      {feedback.message}
    </p>
  );
}

export function SignUpForm() {
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    if (name.length < 2 || name.length > 100) {
      setFeedback({ type: "error", message: "Enter a name between 2 and 100 characters." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFeedback({ type: "error", message: "Enter a valid email address." });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setFeedback({ type: "error", message: "Choose a password between 8 and 128 characters." });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      await authClient.signUp.email({
        name,
        email,
        password,
        callbackURL: `${window.location.origin}/auth/verify-email`,
      });
      let data: Awaited<ReturnType<typeof authClient.getSession>>["data"] = null;
      let sessionCheckFailed = false;
      try {
        ({ data } = await authClient.getSession());
      } catch {
        sessionCheckFailed = true;
      }
      if (data?.user) {
        window.location.replace("/account");
        return;
      }
      form.reset();
      setFeedback({
        type: "success",
        message: sessionCheckFailed
          ? "Your account was created, but we could not confirm a signed-in session. Try signing in; if verification is enabled, check your email first."
          : "Your account was created. If email verification is enabled, check your email before signing in.",
      });
    } catch (error) {
      setFeedback({ type: "error", message: messageForAuthError(error, "We could not create your account. Please try again.") });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="signup-name">Your name</label>
        <input autoComplete="name" id="signup-name" maxLength={100} name="name" required />
      </div>
      <div className="field">
        <label htmlFor="signup-email">Email address</label>
        <input autoComplete="email" id="signup-email" maxLength={254} name="email" required type="email" />
      </div>
      <div className="field">
        <label htmlFor="signup-password">Password</label>
        <input autoComplete="new-password" id="signup-password" maxLength={128} minLength={8} name="password" required type="password" />
        <span className="field-help">Use at least 8 characters.</span>
      </div>
      <AuthFeedback feedback={feedback} />
      <button className="button" disabled={isSubmitting} type="submit">
        {isSubmitting ? "Creating account…" : "Create account"}
      </button>
      <p className="auth-switch">Already registered? <Link href="/auth/sign-in">Sign in</Link></p>
    </form>
  );
}

export function SignInForm({ redirectTo }: { redirectTo?: string }) {
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
      setFeedback({ type: "error", message: "Enter a valid email address and password." });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      await authClient.signIn.email({ email, password });
      window.location.replace(safeRedirectTo(redirectTo));
    } catch (error) {
      setFeedback({ type: "error", message: messageForAuthError(error, "We could not sign you in. Check your details and try again.") });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="signin-email">Email address</label>
        <input autoComplete="email" id="signin-email" maxLength={254} name="email" required type="email" />
      </div>
      <div className="field">
        <label htmlFor="signin-password">Password</label>
        <input autoComplete="current-password" id="signin-password" name="password" required type="password" />
      </div>
      <p className="auth-inline-link"><Link href="/auth/forgot-password">Forgot your password?</Link></p>
      <AuthFeedback feedback={feedback} />
      <button className="button" disabled={isSubmitting} type="submit">
        {isSubmitting ? "Signing in…" : "Sign in"}
      </button>
      <p className="auth-switch">New to hevi hevi? <Link href="/auth/sign-up">Create an account</Link></p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFeedback({ type: "error", message: "Enter a valid email address." });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      await authClient.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      setFeedback({
        type: "success",
        message: "If an account exists for this email, password reset instructions will be sent.",
      });
      form.reset();
    } catch {
      setFeedback({ type: "error", message: "We could not request a password reset. Please try again later." });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="forgot-email">Email address</label>
        <input autoComplete="email" id="forgot-email" maxLength={254} name="email" required type="email" />
      </div>
      <AuthFeedback feedback={feedback} />
      <button className="button" disabled={isSubmitting} type="submit">
        {isSubmitting ? "Sending…" : "Send reset instructions"}
      </button>
      <p className="auth-switch"><Link href="/auth/sign-in">Back to sign in</Link></p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token?: string }) {
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || !token) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmPassword") ?? "");
    if (password.length < 8 || password.length > 128) {
      setFeedback({ type: "error", message: "Choose a password between 8 and 128 characters." });
      return;
    }
    if (password !== confirmation) {
      setFeedback({ type: "error", message: "The passwords do not match." });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      await authClient.resetPassword({ newPassword: password, token });
      setFeedback({ type: "success", message: "Your password has been reset. You can now sign in." });
      form.reset();
    } catch {
      setFeedback({ type: "error", message: "This reset link is invalid or expired. Request a new one and try again." });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      {!token && <AuthFeedback feedback={{ type: "error", message: "This password reset link is missing its token. Request a new link." }} />}
      <div className="field">
        <label htmlFor="reset-password">New password</label>
        <input autoComplete="new-password" disabled={!token} id="reset-password" maxLength={128} minLength={8} name="password" required type="password" />
      </div>
      <div className="field">
        <label htmlFor="reset-confirm-password">Confirm new password</label>
        <input autoComplete="new-password" disabled={!token} id="reset-confirm-password" maxLength={128} minLength={8} name="confirmPassword" required type="password" />
      </div>
      <AuthFeedback feedback={feedback} />
      <button className="button" disabled={isSubmitting || !token} type="submit">
        {isSubmitting ? "Updating password…" : "Reset password"}
      </button>
      <p className="auth-switch"><Link href="/auth/sign-in">Back to sign in</Link></p>
    </form>
  );
}

export function VerifyEmailStatus({ token }: { token?: string }) {
  const [feedback, setFeedback] = useState<Feedback>(
    token
      ? null
      : { type: "error", message: "No verification token was found. Use the link in your email or request another verification email." },
  );
  const [isResending, setIsResending] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    void authClient.verifyEmail({ query: { token } })
      .then(() => setFeedback({ type: "success", message: "Your email is verified. You can now sign in." }))
      .catch(() => setFeedback({ type: "error", message: "This verification link is invalid or expired. Request another verification email below." }));
  }, [token]);

  async function resendVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isResending) return;
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFeedback({ type: "error", message: "Enter a valid email address." });
      return;
    }

    setIsResending(true);
    setFeedback(null);
    try {
      await authClient.sendVerificationEmail({
        email,
        callbackURL: `${window.location.origin}/auth/verify-email`,
      });
      setFeedback({ type: "success", message: "If the account needs verification, a new email will be sent." });
      form.reset();
    } catch {
      setFeedback({ type: "error", message: "We could not request a verification email. Please try again later." });
    } finally {
      setIsResending(false);
    }
  }

  return (
    <div className="auth-form">
      {feedback
        ? <AuthFeedback feedback={feedback} />
        : <p className="auth-feedback" role="status">Verifying your email…</p>}
      <form className="auth-form" onSubmit={resendVerification}>
        <div className="field">
          <label htmlFor="verify-email">Email address</label>
          <input autoComplete="email" id="verify-email" maxLength={254} name="email" required type="email" />
        </div>
        <button className="button button-secondary" disabled={isResending} type="submit">
          {isResending ? "Sending…" : "Resend verification email"}
        </button>
      </form>
      {feedback && (
        <p className="auth-switch">
          <Link href="/auth/sign-in">Go to sign in</Link>
        </p>
      )}
    </div>
  );
}
