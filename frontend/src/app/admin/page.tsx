import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { SignOutButton } from "@/components/auth/auth-navigation";
import { PageShell } from "@/components/site-shell";
import { getAdminAccess, getAdminCategories, getAdminSuppliers } from "@/lib/admin-access";

export const metadata: Metadata = {
  title: "Admin dashboard",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const access = await getAdminAccess();
  if (access.kind === "signed-out") redirect("/auth/sign-in?redirectTo=%2Fadmin");
  if (access.kind !== "admin") {
    return (
      <PageShell>
        <main className="page-main shell admin-page">
          <section className="account-panel" role="alert">
            <h1>Admin access unavailable</h1>
            <p>
              {access.kind === "unverified"
                ? "Verify your sign-in email before accessing admin tools."
                : "This verified account has not been granted marketplace admin access."}
            </p>
            <div className="account-actions">
              <Link className="button button-secondary" href="/account">Return to your account</Link>
              <SignOutButton />
            </div>
          </section>
        </main>
      </PageShell>
    );
  }

  const [suppliers, categories] = await Promise.all([
    getAdminSuppliers(),
    getAdminCategories(),
  ]);

  return (
    <PageShell>
      <AdminDashboard categories={categories} initialSuppliers={suppliers} />
    </PageShell>
  );
}
