"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { AdminEnquirySummary, AdminSupplierSummary } from "@/lib/admin-types";

type AdminCategory = { id: string; slug: string; name: string };
type Feedback = { type: "success" | "error"; message: string } | null;
type AdminSupplier = AdminSupplierSummary;
type EnquiryStatus = AdminEnquirySummary["status"];

const enquiryStatuses: EnquiryStatus[] = ["new", "viewed", "responded", "quoted", "closed", "spam"];

function statusLabel(status: string): string {
  return status.replace(/_/g, " ");
}

function enquiryDetails(enquiry: AdminEnquirySummary) {
  return (
    <>
      <div className="admin-enquiry-heading">
        <strong>{enquiry.contactName}</strong>
        <span className={`admin-status ${enquiry.status}`}>{statusLabel(enquiry.status)}</span>
        <time dateTime={enquiry.createdAt}>
          {new Date(enquiry.createdAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })}
        </time>
      </div>
      <p className="muted">{enquiry.listingTitle} · {enquiry.equipmentName}</p>
      <p>{enquiry.message}</p>
      <p className="muted">
        {[enquiry.contactPhone, enquiry.contactEmail, enquiry.projectLocation, `Preferred contact: ${enquiry.preferredContactMethod}`]
          .filter(Boolean).join(" · ")}
      </p>
      {(enquiry.requestedStartDate || enquiry.requestedDuration) && (
        <p className="muted">
          {enquiry.requestedStartDate ? `Start: ${enquiry.requestedStartDate}` : ""}
          {enquiry.requestedStartDate && enquiry.requestedDuration ? " · " : ""}
          {enquiry.requestedDuration
            ? `Duration: ${enquiry.requestedDuration} ${enquiry.requestedDurationUnit ?? ""}`
            : ""}
        </p>
      )}
    </>
  );
}

async function responseError(response: Response, fallback: string): Promise<string> {
  try {
    const body = await response.json() as { error?: unknown };
    return typeof body.error === "string" ? body.error : fallback;
  } catch {
    return fallback;
  }
}

export function AdminDashboard({
  initialSuppliers,
  categories,
}: {
  initialSuppliers: AdminSupplier[];
  categories: AdminCategory[];
}) {
  const router = useRouter();
  const [suppliers, setSuppliers] = useState(initialSuppliers);
  const [supplierFeedback, setSupplierFeedback] = useState<Feedback>(null);
  const [listingFeedback, setListingFeedback] = useState<Record<string, Feedback>>({});
  const [enquiryFeedback, setEnquiryFeedback] = useState<Record<string, Feedback>>({});
  const [updatingEnquiries, setUpdatingEnquiries] = useState<Record<string, boolean>>({});
  const [isCreatingSupplier, setIsCreatingSupplier] = useState(false);

  async function reloadSuppliers() {
    const response = await fetch("/api/admin/suppliers", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(await responseError(response, "Could not reload supplier data."));
    }
    const result = await response.json() as { suppliers: AdminSupplier[] };
    setSuppliers(result.suppliers);
  }

  async function createSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isCreatingSupplier) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const body: Record<string, unknown> = Object.fromEntries(data.entries());
    body.confirmSupplierVerified = data.get("confirmSupplierVerified") === "on";

    setIsCreatingSupplier(true);
    setSupplierFeedback(null);
    try {
      const response = await fetch("/api/admin/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        setSupplierFeedback({ type: "error", message: await responseError(response, "Could not create supplier.") });
        return;
      }
      const result = await response.json() as { supplier: { id: string; businessName: string } };
      setSuppliers((current) => [{
        ...result.supplier,
        verificationStatus: "verified",
        businessEmail: typeof body.businessEmail === "string" && body.businessEmail ? body.businessEmail : null,
        businessPhone: typeof body.businessPhone === "string" && body.businessPhone ? body.businessPhone : null,
        county: typeof body.county === "string" && body.county ? body.county : null,
        town: typeof body.town === "string" && body.town ? body.town : null,
        listingCount: 0,
        equipment: [],
        enquiries: [],
      }, ...current]);
      form.reset();
      router.refresh();
      setSupplierFeedback({ type: "success", message: "Verified supplier created. Add equipment listings below." });
    } catch {
      setSupplierFeedback({ type: "error", message: "Could not reach the admin service. Please try again." });
    } finally {
      setIsCreatingSupplier(false);
    }
  }

  async function createListing(event: FormEvent<HTMLFormElement>, supplierId: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const imageFiles = formData.getAll("images").filter(
      (entry): entry is File => entry instanceof File && entry.size > 0,
    );
    if (imageFiles.length > 1) {
      setListingFeedback((current) => ({ ...current, [supplierId]: { type: "error", message: "Upload one primary photo per listing." } }));
      return;
    }
    if (imageFiles.reduce((total, file) => total + file.size, 0) > 4 * 1024 * 1024) {
      setListingFeedback((current) => ({ ...current, [supplierId]: { type: "error", message: "Keep the image size under 4 MiB." } }));
      return;
    }

    const button = form.querySelector<HTMLButtonElement>("button[type=submit]");
    if (button) button.disabled = true;
    setListingFeedback((current) => ({ ...current, [supplierId]: null }));
    try {
      const response = await fetch(`/api/admin/suppliers/${supplierId}/listings`, {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        const message = await responseError(response, "Could not create listing.");
        setListingFeedback((current) => ({
          ...current,
          [supplierId]: { type: "error", message },
        }));
        return;
      }
      form.reset();
      setSuppliers((current) => current.map((supplier) => (
        supplier.id === supplierId ? { ...supplier, listingCount: supplier.listingCount + 1 } : supplier
      )));
      router.refresh();
      try {
        await reloadSuppliers();
      } catch {
        setListingFeedback((current) => ({
          ...current,
          [supplierId]: {
            type: "error",
            message: "Listing published, but dashboard data could not be reloaded. Refresh the page to see the listing.",
          },
        }));
        return;
      }
      setListingFeedback((current) => ({ ...current, [supplierId]: { type: "success", message: "Listing published successfully." } }));
    } catch {
      setListingFeedback((current) => ({ ...current, [supplierId]: { type: "error", message: "Could not reach the admin service. Please try again." } }));
    } finally {
      if (button) button.disabled = false;
    }
  }

  async function updateEnquiryStatus(
    event: FormEvent<HTMLFormElement>,
    supplierId: string,
    enquiryId: string,
  ) {
    event.preventDefault();
    if (updatingEnquiries[enquiryId]) return;
    const formData = new FormData(event.currentTarget);
    const status = formData.get("status");

    setUpdatingEnquiries((current) => ({ ...current, [enquiryId]: true }));
    setEnquiryFeedback((current) => ({ ...current, [enquiryId]: null }));
    try {
      const response = await fetch(`/api/admin/enquiries/${enquiryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        const message = await responseError(response, "Could not update enquiry status.");
        setEnquiryFeedback((current) => ({
          ...current,
          [enquiryId]: { type: "error", message },
        }));
        return;
      }
      const result = await response.json() as { enquiry: { id: string; status: EnquiryStatus } };
      setSuppliers((current) => current.map((supplier) => supplier.id === supplierId
        ? {
          ...supplier,
          enquiries: supplier.enquiries.map((enquiry) => enquiry.id === result.enquiry.id
            ? { ...enquiry, status: result.enquiry.status }
            : enquiry),
        }
        : supplier));
      router.refresh();
      setEnquiryFeedback((current) => ({
        ...current,
        [enquiryId]: { type: "success", message: "Enquiry status updated." },
      }));
    } catch {
      setEnquiryFeedback((current) => ({
        ...current,
        [enquiryId]: { type: "error", message: "Could not reach the admin service. Please try again." },
      }));
    } finally {
      setUpdatingEnquiries((current) => ({ ...current, [enquiryId]: false }));
    }
  }

  function enquiryStatusForm(supplierId: string, enquiry: AdminEnquirySummary) {
    return (
      <>
        <form
          className="admin-enquiry-actions"
          onSubmit={(event) => void updateEnquiryStatus(event, supplierId, enquiry.id)}
        >
          <label htmlFor={`enquiry-status-${enquiry.id}`}>Update status</label>
          <select defaultValue={enquiry.status} id={`enquiry-status-${enquiry.id}`} name="status">
            {enquiryStatuses.map((status) => (
              <option key={status} value={status}>{statusLabel(status)}</option>
            ))}
          </select>
          <button className="button button-secondary" disabled={updatingEnquiries[enquiry.id]} type="submit">
            {updatingEnquiries[enquiry.id] ? "Saving…" : "Save status"}
          </button>
        </form>
        {enquiryFeedback[enquiry.id] && (
          <p
            className={`admin-feedback ${enquiryFeedback[enquiry.id]?.type}`}
            role={enquiryFeedback[enquiry.id]?.type === "error" ? "alert" : "status"}
          >
            {enquiryFeedback[enquiry.id]?.message}
          </p>
        )}
      </>
    );
  }

  return (
    <main className="page-main shell admin-page">
      <section className="page-heading">
        <span className="eyebrow">Marketplace administration</span>
        <h1>Admin dashboard</h1>
        <p className="lead">Manage suppliers, equipment listings, and incoming enquiries.</p>
      </section>

      <section className="admin-panel">
        <h2>Add a supplier</h2>
        <p className="muted">Supplier business records do not create supplier login accounts.</p>
        <form className="admin-form" onSubmit={createSupplier}>
          <div className="admin-form-grid">
            <div className="field">
              <label htmlFor="business-name">Business name</label>
              <input autoComplete="organization" id="business-name" maxLength={160} name="businessName" required />
            </div>
            <div className="field">
              <label htmlFor="business-email">Business email</label>
              <input autoComplete="email" id="business-email" maxLength={254} name="businessEmail" type="email" />
            </div>
            <div className="field">
              <label htmlFor="business-phone">Business phone</label>
              <input autoComplete="tel" id="business-phone" maxLength={32} name="businessPhone" />
            </div>
            <div className="field">
              <label htmlFor="business-county">County</label>
              <input id="business-county" maxLength={100} name="county" />
            </div>
            <div className="field">
              <label htmlFor="business-town">Town</label>
              <input id="business-town" maxLength={100} name="town" />
            </div>
            <div className="field">
              <label htmlFor="business-address">Physical address</label>
              <input id="business-address" maxLength={300} name="physicalAddress" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="business-description">Business description</label>
            <textarea id="business-description" maxLength={2000} name="businessDescription" />
          </div>
          <label className="admin-confirmation">
            <input name="confirmSupplierVerified" required type="checkbox" />
            <span>I have verified this supplier’s identity and have permission to publish its business and listing information.</span>
          </label>
          {supplierFeedback && (
            <p className={`admin-feedback ${supplierFeedback.type}`} role={supplierFeedback.type === "error" ? "alert" : "status"}>
              {supplierFeedback.message}
            </p>
          )}
          <button className="button" disabled={isCreatingSupplier} type="submit">
            {isCreatingSupplier ? "Creating supplier…" : "Create verified supplier"}
          </button>
        </form>
      </section>

      <section className="admin-section">
        <div className="section-heading">
          <div>
            <h2>Suppliers and listings</h2>
            <p>{suppliers.length} supplier{suppliers.length === 1 ? "" : "s"}</p>
          </div>
        </div>
        {suppliers.length === 0
          ? <p className="empty-state">No suppliers have been added yet.</p>
          : (
            <div className="admin-supplier-list">
              {suppliers.map((supplier) => {
                const pendingEnquiries = supplier.enquiries.filter(
                  (enquiry) => enquiry.status !== "closed" && enquiry.status !== "spam",
                );
                const finishedEnquiries = supplier.enquiries.filter((enquiry) => enquiry.status === "closed");
                const spamEnquiries = supplier.enquiries.filter((enquiry) => enquiry.status === "spam");
                return (
                <details className="admin-supplier" key={supplier.id}>
                  <summary>
                    <span>
                      <strong>{supplier.businessName}</strong>
                      <small>{[supplier.town, supplier.county].filter(Boolean).join(", ") || "Location not provided"}</small>
                      <small className={`admin-status ${supplier.verificationStatus}`}>
                        {statusLabel(supplier.verificationStatus)}
                      </small>
                    </span>
                    <span className="admin-supplier-count">
                      {supplier.equipment.length} equipment · {supplier.listingCount} listing{supplier.listingCount === 1 ? "" : "s"}
                    </span>
                  </summary>
                  <div className="admin-supplier-content">
                    <p className="muted">
                      {[supplier.businessEmail, supplier.businessPhone].filter(Boolean).join(" · ") || "No business contact details"}
                    </p>
                    <h3>Equipment and listings</h3>
                    {supplier.equipment.length === 0
                      ? <p className="empty-state">No equipment has been added for this supplier.</p>
                      : (
                        <div className="admin-equipment-list">
                          {supplier.equipment.map((equipment) => (
                            <article className="admin-equipment" key={equipment.id}>
                              <div>
                                <strong>{equipment.equipmentName}</strong>
                                <p className="muted">
                                  {[equipment.categoryName, equipment.brand, equipment.model, equipment.yearOfManufacture]
                                    .filter(Boolean).join(" · ")}
                                  {equipment.condition ? ` · ${statusLabel(equipment.condition)}` : ""}
                                </p>
                                {equipment.inventoryType === "quantity" && (
                                  <p className="muted">
                                    {equipment.quantityAvailable} of {equipment.quantityTotal} available
                                  </p>
                                )}
                              </div>
                              {equipment.listings.length === 0
                                ? <p className="muted">No listing</p>
                                : (
                                  <ul className="admin-listing-list">
                                    {equipment.listings.map((listing) => (
                                      <li key={listing.id}>
                                        <strong>{listing.title}</strong>
                                        <span className={`admin-status ${listing.status}`}>{statusLabel(listing.status)}</span>
                                        <span>KES {Number(listing.hireRate).toLocaleString()} / {listing.rateUnit}</span>
                                        {[listing.town, listing.county].filter(Boolean).length > 0
                                          && <span>{[listing.town, listing.county].filter(Boolean).join(", ")}</span>}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                            </article>
                          ))}
                        </div>
                      )}
                    <section className="admin-enquiries">
                        <p className="muted">Pending includes every non-spam enquiry until it is closed. Spam is listed separately.</p>
                      <h3>Pending enquiries ({pendingEnquiries.length})</h3>
                      {pendingEnquiries.length === 0
                        ? <p className="empty-state">No pending enquiries.</p>
                        : (
                          <div className="admin-enquiry-list">
                            {pendingEnquiries.map((enquiry) => (
                              <article className="admin-enquiry" key={enquiry.id}>
                                {enquiryDetails(enquiry)}
                                {enquiryStatusForm(supplier.id, enquiry)}
                              </article>
                            ))}
                          </div>
                        )}
                      <h3>Finished enquiries ({finishedEnquiries.length})</h3>
                      {finishedEnquiries.length === 0
                        ? <p className="empty-state">No finished enquiries.</p>
                        : (
                          <div className="admin-enquiry-list">
                            {finishedEnquiries.map((enquiry) => (
                              <article className="admin-enquiry" key={enquiry.id}>
                                {enquiryDetails(enquiry)}
                                {enquiryStatusForm(supplier.id, enquiry)}
                              </article>
                            ))}
                          </div>
                        )}
                      {spamEnquiries.length > 0 && (
                        <>
                          <h3>Spam enquiries ({spamEnquiries.length})</h3>
                          <div className="admin-enquiry-list">
                            {spamEnquiries.map((enquiry) => (
                              <article className="admin-enquiry" key={enquiry.id}>
                                {enquiryDetails(enquiry)}
                                {enquiryStatusForm(supplier.id, enquiry)}
                              </article>
                            ))}
                          </div>
                        </>
                      )}
                    </section>
                    <h3>Add equipment and publish a listing</h3>
                    <form className="admin-form" onSubmit={(event) => void createListing(event, supplier.id)}>
                      <div className="admin-form-grid">
                        <div className="field">
                          <label htmlFor={`equipment-name-${supplier.id}`}>Equipment name</label>
                          <input id={`equipment-name-${supplier.id}`} maxLength={160} name="equipmentName" required />
                        </div>
                        <div className="field">
                          <label htmlFor={`category-${supplier.id}`}>Category</label>
                          <select defaultValue="" id={`category-${supplier.id}`} name="categoryId" required>
                            <option disabled value="">Choose a category</option>
                            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                          </select>
                        </div>
                        <div className="field">
                          <label htmlFor={`brand-${supplier.id}`}>Brand</label>
                          <input id={`brand-${supplier.id}`} maxLength={100} name="brand" />
                        </div>
                        <div className="field">
                          <label htmlFor={`model-${supplier.id}`}>Model</label>
                          <input id={`model-${supplier.id}`} maxLength={100} name="model" />
                        </div>
                        <div className="field">
                          <label htmlFor={`year-${supplier.id}`}>Year of manufacture</label>
                          <input id={`year-${supplier.id}`} max={2200} min={1900} name="yearOfManufacture" type="number" />
                        </div>
                        <div className="field">
                          <label htmlFor={`condition-${supplier.id}`}>Condition</label>
                          <select defaultValue="" id={`condition-${supplier.id}`} name="condition">
                            <option value="">Not specified</option>
                            <option value="new">New</option>
                            <option value="excellent">Excellent</option>
                            <option value="good">Good</option>
                            <option value="fair">Fair</option>
                            <option value="needs_repair">Needs repair</option>
                          </select>
                        </div>
                        <div className="field">
                          <label htmlFor={`inventory-type-${supplier.id}`}>Inventory type</label>
                          <select defaultValue="individual" id={`inventory-type-${supplier.id}`} name="inventoryType">
                            <option value="individual">Individual item</option>
                            <option value="quantity">Quantity available</option>
                          </select>
                        </div>
                        <div className="field">
                          <label htmlFor={`quantity-${supplier.id}`}>Quantity (for quantity inventory)</label>
                          <input defaultValue="1" id={`quantity-${supplier.id}`} max={100000} min={1} name="quantity" type="number" />
                        </div>
                        <div className="field">
                          <label htmlFor={`listing-title-${supplier.id}`}>Public listing title</label>
                          <input id={`listing-title-${supplier.id}`} maxLength={180} name="title" required />
                        </div>
                        <div className="field">
                          <label htmlFor={`hire-rate-${supplier.id}`}>Hire rate (KES)</label>
                          <input id={`hire-rate-${supplier.id}`} min="0.01" name="hireRate" required step="0.01" type="number" />
                        </div>
                        <div className="field">
                          <label htmlFor={`rate-unit-${supplier.id}`}>Rate period</label>
                          <select defaultValue="day" id={`rate-unit-${supplier.id}`} name="rateUnit">
                            <option value="hour">Per hour</option>
                            <option value="day">Per day</option>
                            <option value="week">Per week</option>
                            <option value="month">Per month</option>
                          </select>
                        </div>
                        <div className="field">
                          <label htmlFor={`county-${supplier.id}`}>Listing county</label>
                          <input id={`county-${supplier.id}`} maxLength={100} name="county" />
                        </div>
                        <div className="field">
                          <label htmlFor={`town-${supplier.id}`}>Listing town</label>
                          <input id={`town-${supplier.id}`} maxLength={100} name="town" />
                        </div>
                        <div className="field">
                          <label htmlFor={`location-${supplier.id}`}>Location details</label>
                          <input id={`location-${supplier.id}`} maxLength={250} name="locationText" />
                        </div>
                      </div>
                      <div className="field">
                        <label htmlFor={`equipment-description-${supplier.id}`}>Equipment description</label>
                        <textarea id={`equipment-description-${supplier.id}`} maxLength={4000} name="equipmentDescription" />
                      </div>
                      <div className="field">
                        <label htmlFor={`listing-description-${supplier.id}`}>Listing description</label>
                        <textarea id={`listing-description-${supplier.id}`} maxLength={4000} name="description" />
                      </div>
                      <div className="admin-form-grid">
                        <label className="admin-confirmation">
                          <input name="deliveryAvailable" type="checkbox" />
                          <span>Delivery is available</span>
                        </label>
                        <label className="admin-confirmation">
                          <input name="operatorAvailable" type="checkbox" />
                          <span>An operator is available</span>
                        </label>
                      </div>
                      <div className="field">
                        <label htmlFor={`listing-images-${supplier.id}`}>Supplier photos</label>
                        <input
                          accept="image/jpeg,image/png,image/webp"
                          id={`listing-images-${supplier.id}`}
                          name="images"
                          type="file"
                        />
                        <span className="field-help">Optional primary photo. JPEG, PNG, or WebP, up to 4 MiB.</span>
                      </div>
                      <p className="field-help">This listing will be published immediately. A verified supplier confirmation is required to create this supplier.</p>
                      {listingFeedback[supplier.id] && (
                        <p className={`admin-feedback ${listingFeedback[supplier.id]?.type}`} role={listingFeedback[supplier.id]?.type === "error" ? "alert" : "status"}>
                          {listingFeedback[supplier.id]?.message}
                        </p>
                      )}
                      <button className="button" type="submit">Create and publish listing</button>
                    </form>
                  </div>
                </details>
                );
              })}
            </div>
          )}
      </section>
    </main>
  );
}
