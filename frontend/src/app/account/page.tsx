import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { SignOutButton } from "@/components/auth/auth-navigation";
import { InfoBanner, PageShell } from "@/components/site-shell";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const { data: session, error } = await auth.getSession();
  if (error) throw new Error(`Unable to load your account session: ${error.message}`);
  if (!session?.user) redirect("/auth/sign-in?redirectTo=%2Faccount");

  return (
    <PageShell>
      <main className="page-main shell">
        <section className="page-heading">
          <span className="eyebrow">Your account</span>
          <h1>Welcome, {session.user.name || session.user.email}</h1>
          <p className="lead">Signed in as {session.user.email}.</p>
        </section>
        <section className="account-panel">
          <InfoBanner>
            Your account is authenticated. Accounts do not have renter, supplier, or admin roles, and marketplace management is not available here.
          </InfoBanner>
          <div className="account-actions">
            <SignOutButton />
          </div>
        </section>
      </main>
    </PageShell>
  );
}
