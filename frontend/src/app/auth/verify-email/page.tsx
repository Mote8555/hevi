import type { Metadata } from "next";
import { VerifyEmailStatus } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Verify your email" };

export default function VerifyEmailPage() {
  return (
    <>
      <span className="eyebrow">Account verification</span>
      <h1 className="auth-title">Verify your email</h1>
      <p className="auth-description">Enter the verification code sent to your email address.</p>
      <VerifyEmailStatus />
    </>
  );
}
