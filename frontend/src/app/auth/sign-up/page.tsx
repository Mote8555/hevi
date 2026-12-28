import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <>
      <span className="eyebrow">Join hevi hevi</span>
      <h1 className="auth-title">Create your account</h1>
      <p className="auth-description">Use your email to create an account. Account registration does not verify a supplier or grant workspace permissions.</p>
      <SignUpForm />
    </>
  );
}
