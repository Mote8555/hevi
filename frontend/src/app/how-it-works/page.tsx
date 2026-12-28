import type { Metadata } from "next";
import Link from "next/link";
import { InfoBanner, PageShell } from "@/components/site-shell";

export const metadata: Metadata = {
  title: "How equipment hire enquiries work",
  description: "Learn how to browse equipment and contact a supplier through hevi hevi.",
};

const steps = [
  ["Find equipment", "Browse published equipment listings. Confirm specifications and availability with the supplier."],
  ["Send an enquiry", "Share a preferred contact method, project area, dates, and requirements. Your enquiry is saved and shared with the selected supplier."],
  ["Review the supplier response", "Discuss the quote, delivery, operator needs, and hire terms directly with the supplier."],
  ["Confirm independently", "An enquiry is not a booking. Confirm rates, availability, and terms with the supplier before making arrangements."],
];

export default function HowItWorksPage() {
  return (
    <PageShell>
      <main className="page-main shell">
        <section className="page-heading">
          <span className="eyebrow">A clear path from search to supplier</span>
          <h1>How it works</h1>
          <p className="lead">Browse, enquire, and confirm the details directly with the equipment supplier.</p>
        </section>
        <InfoBanner>Confirm specifications, availability, and hire terms directly with each supplier.</InfoBanner>
        <section className="section-compact steps-grid" aria-label="Hiring steps">
          {steps.map(([title, description], index) => (
            <article className="content-panel step-card" key={title}>
              <span className="step-number">0{index + 1}</span>
              <h2>{title}</h2>
              <p>{description}</p>
            </article>
          ))}
        </section>
        <p className="section-compact"><Link className="button" href="/equipment">Browse equipment</Link></p>
      </main>
    </PageShell>
  );
}
