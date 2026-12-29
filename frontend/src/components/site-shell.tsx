"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AuthNavigation } from "@/components/auth/auth-navigation";

const navigation = [
  { href: "/", label: "Home" },
  { href: "/equipment", label: "Equipment" },
  { href: "/how-it-works", label: "How it works" },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link className="brand" href="/" aria-label="hevi hevi home">
          <span className="brand-mark" aria-hidden="true">H</span>
          <span>Hevi <strong>Hevi</strong></span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map((item) => {
            const active = item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={active ? "nav-link active" : "nav-link"}
                href={item.href}
                key={item.href}
              >
                {item.label}
              </Link>
            );
          })}
          <AuthNavigation />
        </nav>
        <Link className="button button-small" href="/equipment">Browse equipment</Link>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell footer-grid">
        <div>
          <Link className="brand brand-footer" href="/">
            <span className="brand-mark" aria-hidden="true">H</span>
            <span>Hevi <strong>Hevi</strong></span>
          </Link>
          <p>HeviHevi is a Construction equipment discovery and enquiry marketplace. Based in Kenya,we offer a wide range of construction equipments for hire including skilled operators.</p>
        </div>
        <div>
          <h2>Explore</h2>
          <Link href="/equipment">All equipment</Link>
          <Link href="/how-it-works">How it works</Link>
        </div>
        <p className="footer-note">© {new Date().getFullYear()} Hevi Hevi. All rights reserved.</p>
      </div>
    </footer>
  );
}

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      {children}
      <SiteFooter />
    </>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav className="breadcrumbs shell" aria-label="Breadcrumb">
      <ol>
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`}>
            {item.href ? <Link href={item.href}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function SampleBanner({ children = "Illustrative sample content — not verified supplier inventory." }: { children?: ReactNode }) {
  return <aside className="sample-banner" role="note"><strong>Sample data</strong><span>{children}</span></aside>;
}

export function InfoBanner({ children }: { children: ReactNode }) {
  return <aside className="sample-banner" role="note"><strong>Please note</strong><span>{children}</span></aside>;
}

export function StatusBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "success" | "warning" | "danger" }) {
  return <span className={`status-badge ${tone}`}>{children}</span>;
}
