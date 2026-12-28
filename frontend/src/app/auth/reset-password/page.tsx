import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = Array.isArray(params.token) ? params.token[0] : params.token;

  return (
    <>
      <span className="eyebrow">Account help</span>
      <h1 className="auth-title">Choose a new password</h1>
      <p className="auth-description">Use a new password you have not used for this account before.</p>
      <ResetPasswordForm token={token} />
    </>
  );
}
