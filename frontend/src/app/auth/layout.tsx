import type { ReactNode } from "react";
import { PageShell } from "@/components/site-shell";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <PageShell>
      <main className="auth-page">
        <section className="auth-card">{children}</section>
      </main>
    </PageShell>
  );
}
