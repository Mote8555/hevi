import type { Metadata } from "next";
import { VerifyEmailStatus } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = Array.isArray(params.token) ? params.token[0] : params.token;

  return (
    <>
      <span className="eyebrow">Account verification</span>
      <h1 className="auth-title">Verify your email</h1>
      <p className="auth-description">We’ll verify the email address associated with your account.</p>
      <VerifyEmailStatus token={token} />
    </>
  );
}
