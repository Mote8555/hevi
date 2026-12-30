import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { SignOutButton } from "@/components/auth/auth-navigation";
import { InfoBanner, PageShell } from "@/components/site-shell";
import { hasAppAdminRole } from "@/lib/admin-access";
import Link from "next/link";
import { getRenterEnquiries } from "@/lib/renter-workspace";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const { data: session, error } = await auth.getSession();
  if (error) throw new Error(`Unable to load your account session: ${error.message}`);
  if (!session?.user) redirect("/auth/sign-in?redirectTo=%2Faccount");
  const [isAdmin, enquiries] = await Promise.all([
    session.user.emailVerified ? hasAppAdminRole(session.user.id) : Promise.resolve(false),
    getRenterEnquiries(session.user.id, session.user.email, session.user.emailVerified),
  ]);
  const pendingEnquiries = enquiries.filter(
    (enquiry) => enquiry.status !== "closed" && enquiry.status !== "spam",
  );
  const closedEnquiries = enquiries.filter((enquiry) => enquiry.status === "closed");

  return (
    <PageShell>
      <main className="page-main shell renter-workspace">
        <section className="page-heading">
          <span className="eyebrow">Renter workspace</span>
          <h1>Welcome, {session.user.name || session.user.email}</h1>
          <p className="lead">Keep track of your equipment enquiries in one place.</p>
          <Link className="button" href="/equipment">Browse equipment</Link>
        </section>
        {!session.user.emailVerified && (
          <InfoBanner>
            Verify your email to securely include earlier guest enquiries submitted with {session.user.email}.
          </InfoBanner>
        )}
        <section className="renter-enquiries" aria-labelledby="pending-enquiries-heading">
          <div className="renter-section-heading">
            <div>
              <span className="eyebrow">In progress</span>
              <h2 id="pending-enquiries-heading">Pending enquiries</h2>
            </div>
            <span className="renter-enquiry-count">{pendingEnquiries.length}</span>
          </div>
          {pendingEnquiries.length === 0
            ? (
              <div className="renter-empty-state">
                <h3>No pending enquiries yet</h3>
                <p>Browse equipment and contact a supplier to start an enquiry.</p>
                <Link className="button button-secondary" href="/equipment">Browse equipment</Link>
              </div>
            )
            : (
              <div className="renter-enquiry-list">
                {pendingEnquiries.map((enquiry) => (
                  <article className="renter-enquiry-card" key={enquiry.id}>
                    <div className="renter-enquiry-heading">
                      <div>
                        <span className={`renter-status ${enquiry.status}`}>
                          {enquiry.status.replace(/_/g, " ")}
                        </span>
                        <h3>{enquiry.listingTitle}</h3>
                      </div>
                      <time dateTime={enquiry.createdAt}>
                        {new Date(enquiry.createdAt).toLocaleDateString("en-KE", { timeZone: "Africa/Nairobi" })}
                      </time>
                    </div>
                    <p className="renter-enquiry-supplier">Enquiry sent to {enquiry.supplierName}</p>
                    <p>{enquiry.message}</p>
                    <div className="renter-enquiry-meta">
                      {enquiry.projectLocation && <span>Project area: {enquiry.projectLocation}</span>}
                      {enquiry.requestedStartDate && <span>Start date: {enquiry.requestedStartDate}</span>}
                      {enquiry.requestedDuration && (
                        <span>Duration: {enquiry.requestedDuration} {enquiry.requestedDurationUnit}</span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
        </section>
        <section className="renter-enquiries" aria-labelledby="closed-enquiries-heading">
          <div className="renter-section-heading">
            <div>
              <span className="eyebrow">Completed</span>
              <h2 id="closed-enquiries-heading">Closed enquiries</h2>
            </div>
            <span className="renter-enquiry-count">{closedEnquiries.length}</span>
          </div>
          {closedEnquiries.length === 0
            ? <p className="renter-empty-closed">No closed enquiries.</p>
            : (
              <div className="renter-enquiry-list">
                {closedEnquiries.map((enquiry) => (
                  <article className="renter-enquiry-card closed" key={enquiry.id}>
                    <div className="renter-enquiry-heading">
                      <div>
                        <span className="renter-status closed">closed</span>
                        <h3>{enquiry.listingTitle}</h3>
                      </div>
                      <time dateTime={enquiry.createdAt}>
                        {new Date(enquiry.createdAt).toLocaleDateString("en-KE", { timeZone: "Africa/Nairobi" })}
                      </time>
                    </div>
                    <p className="renter-enquiry-supplier">Enquiry sent to {enquiry.supplierName}</p>
                    <p>{enquiry.message}</p>
                    {enquiry.projectLocation && <p className="renter-enquiry-meta">Project area: {enquiry.projectLocation}</p>}
                  </article>
                ))}
              </div>
            )}
        </section>
        <section className="renter-account-actions" aria-label="Account actions">
          <p>Signed in as {session.user.email}.</p>
          {isAdmin && <Link className="button button-secondary" href="/admin">Admin dashboard</Link>}
          <SignOutButton />
        </section>
      </main>
    </PageShell>
  );
}
