import Link from "next/link";
import { PageShell } from "@/components/site-shell";

export default function NotFound() {
  return (
    <PageShell>
      <main className="page-main shell">
        <section className="state-screen">
          <span className="eyebrow">404 · Not found</span>
          <h1>We couldn’t find that page</h1>
          <p>Try the equipment catalogue or return to the homepage.</p>
          <div className="hero-actions" style={{ justifyContent: "center" }}>
            <Link className="button" href="/equipment">Browse equipment</Link>
            <Link className="button button-secondary" href="/">Home</Link>
          </div>
        </section>
      </main>
    </PageShell>
  );
}
