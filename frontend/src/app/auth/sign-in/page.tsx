import type { Metadata } from "next";
import { SignInForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string | string[] }>;
}) {
  const params = await searchParams;
  const redirectTo = Array.isArray(params.redirectTo) ? params.redirectTo[0] : params.redirectTo;

  return (
    <>
      <span className="eyebrow">Welcome back</span>
      <h1 className="auth-title">Sign in</h1>
      <p className="auth-description">Sign in to access your account.</p>
      <SignInForm redirectTo={redirectTo} />
    </>
  );
}
