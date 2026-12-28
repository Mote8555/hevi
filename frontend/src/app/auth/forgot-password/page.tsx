import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <span className="eyebrow">Account help</span>
      <h1 className="auth-title">Forgot your password?</h1>
      <p className="auth-description">Enter the email address on your account. If it exists, we’ll send reset instructions.</p>
      <ForgotPasswordForm />
    </>
  );
}
