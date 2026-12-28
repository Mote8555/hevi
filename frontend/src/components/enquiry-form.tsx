"use client";

import { useRef, useState, type FormEvent } from "react";

type ContactMethod = "phone" | "email" | "whatsapp";
type FieldName =
  | "name"
  | "phone"
  | "email"
  | "area"
  | "startDate"
  | "duration"
  | "durationUnit"
  | "contactMethod"
  | "message"
  | "sharingConsent";
type FieldErrors = Partial<Record<FieldName, string>>;
const fieldIds: Record<FieldName, string> = {
  name: "name",
  phone: "phone",
  email: "email",
  area: "area",
  startDate: "startDate",
  duration: "duration",
  durationUnit: "durationUnit",
  contactMethod: "enquiry-contact-method",
  message: "message",
  sharingConsent: "sharingConsent",
};

function localDateValue(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function EnquiryForm({ listingId, listingTitle, supplier }: {
  listingId: string;
  listingTitle: string;
  supplier: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const isSubmittingRef = useRef(false);
  const [contactMethod, setContactMethod] = useState<ContactMethod>("phone");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [apiError, setApiError] = useState("");

  async function submitEnquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingRef.current || submittedId) return;

    const formData = new FormData(event.currentTarget);
    const nextErrors: FieldErrors = {};
    const name = String(formData.get("name") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const area = String(formData.get("area") ?? "").trim();
    const startDate = String(formData.get("startDate") ?? "");
    const duration = Number(formData.get("duration"));
    const message = String(formData.get("message") ?? "").trim();

    if (name.length < 2) nextErrors.name = "Enter your name.";
    if (contactMethod !== "email" && !phone) nextErrors.phone = "Enter a phone number for the selected contact method.";
    if (contactMethod === "email" && !email) nextErrors.email = "Enter an email address for the selected contact method.";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErrors.email = "Enter a valid email address.";
    if (!area) nextErrors.area = "Enter the project town or area.";
    if (!startDate) nextErrors.startDate = "Choose an estimated start date.";
    else if (startDate < localDateValue()) nextErrors.startDate = "Choose today or a future date.";
    if (!Number.isFinite(duration) || duration < 1 || duration > 365) nextErrors.duration = "Enter a duration between 1 and 365.";
    if (message.length < 10) nextErrors.message = "Add at least 10 characters so the supplier can understand your request.";
    if (!formData.get("sharingConsent")) nextErrors.sharingConsent = "Consent is required to share this enquiry with the selected supplier.";

    setErrors(nextErrors);
    setApiError("");
    if (Object.keys(nextErrors).length > 0) {
      const firstError = Object.keys(nextErrors).find((field): field is FieldName => field in fieldIds);
      if (firstError) document.getElementById(fieldIds[firstError])?.focus();
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId,
          name,
          phone,
          email,
          area,
          startDate,
          duration,
          durationUnit: formData.get("durationUnit"),
          contactMethod,
          message,
          sharingConsent: Boolean(formData.get("sharingConsent")),
          marketingConsent: Boolean(formData.get("marketingConsent")),
        }),
      });
      const result: unknown = await response.json();
      const payload = typeof result === "object" && result !== null
        ? result as { enquiryId?: unknown; error?: unknown; fieldErrors?: unknown }
        : {};

      if (!response.ok) {
        const serverFieldErrors = typeof payload.fieldErrors === "object" && payload.fieldErrors !== null
          ? payload.fieldErrors as Record<string, unknown>
          : {};
        const mappedErrors: FieldErrors = {};
        const fields: FieldName[] = ["name", "phone", "email", "area", "startDate", "duration", "durationUnit", "contactMethod", "message", "sharingConsent"];
        for (const field of fields) {
          const fieldError = serverFieldErrors[field];
          if (typeof fieldError === "string") mappedErrors[field] = fieldError;
        }
        setErrors(mappedErrors);
        setApiError(typeof payload.error === "string" ? payload.error : "We could not save your enquiry. Please try again.");
        const firstError = Object.keys(mappedErrors).find((field): field is FieldName => field in fieldIds);
        if (firstError) document.getElementById(fieldIds[firstError])?.focus();
        return;
      }

      if (typeof payload.enquiryId !== "string") {
        setApiError("The request was submitted, but we could not confirm its reference. Please contact support before resubmitting.");
        return;
      }
      formRef.current?.reset();
      setContactMethod("phone");
      setSubmittedId(payload.enquiryId);
    } catch {
      setApiError("Could not confirm the submission status. Your entries are still on this page; check with the supplier before retrying.");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  if (submittedId) {
    return (
      <div className="notice-success" role="status" aria-live="polite">
        <h3>Your enquiry has been sent</h3>
        <p>Your request for <strong>{listingTitle}</strong> was saved and shared with {supplier}.</p>
        <p>Enquiry reference: <strong>{submittedId}</strong>. An enquiry is not a booking.</p>
        <button className="button button-secondary" onClick={() => { setSubmittedId(null); setErrors({}); }} type="button">
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form className="enquiry-form" noValidate onSubmit={submitEnquiry} ref={formRef}>
      <p className="form-listing"><strong>Equipment:</strong> {listingTitle}</p>
      <input name="listingId" type="hidden" value={listingId} />
      <div className="form-grid">
        <div className="field">
          <label htmlFor="name">Your name <span aria-hidden="true">*</span></label>
          <input autoComplete="name" id="name" maxLength={100} name="name" required aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "name-error" : undefined} />
          {errors.name && <span className="field-error" id="name-error">{errors.name}</span>}
        </div>
        <div className="field">
          <label htmlFor="enquiry-contact-method">Preferred contact method <span aria-hidden="true">*</span></label>
          <select
            id="enquiry-contact-method"
            name="contactMethod"
            onChange={(event) => setContactMethod(event.target.value as ContactMethod)}
            value={contactMethod}
            aria-invalid={Boolean(errors.contactMethod)}
            aria-describedby={errors.contactMethod ? "contactMethod-error" : undefined}
          >
            <option value="phone">Phone</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select>
          {errors.contactMethod && <span className="field-error" id="contactMethod-error">{errors.contactMethod}</span>}
        </div>
        <div className="field">
          <label htmlFor="phone">Phone number {contactMethod !== "email" && <span aria-hidden="true">*</span>}</label>
          <input
            autoComplete="tel"
            id="phone"
            maxLength={30}
            name="phone"
            required={contactMethod !== "email"}
            type="tel"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "phone-error" : undefined}
          />
          {errors.phone && <span className="field-error" id="phone-error">{errors.phone}</span>}
        </div>
        <div className="field">
          <label htmlFor="email">Email {contactMethod === "email" && <span aria-hidden="true">*</span>}</label>
          <input
            autoComplete="email"
            id="email"
            maxLength={254}
            name="email"
            required={contactMethod === "email"}
            type="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          {errors.email && <span className="field-error" id="email-error">{errors.email}</span>}
        </div>
        <div className="field">
          <label htmlFor="area">Project town or area <span aria-hidden="true">*</span></label>
          <input
            autoComplete="address-level2"
            id="area"
            maxLength={120}
            name="area"
            required
            aria-invalid={Boolean(errors.area)}
            aria-describedby={errors.area ? "area-error" : undefined}
          />
          {errors.area && <span className="field-error" id="area-error">{errors.area}</span>}
        </div>
        <div className="field">
          <label htmlFor="startDate">Estimated start date <span aria-hidden="true">*</span></label>
          <input
            id="startDate"
            min={localDateValue()}
            name="startDate"
            required
            type="date"
            aria-invalid={Boolean(errors.startDate)}
            aria-describedby={errors.startDate ? "startDate-error" : undefined}
          />
          {errors.startDate && <span className="field-error" id="startDate-error">{errors.startDate}</span>}
        </div>
        <div className="field">
          <label htmlFor="duration">Estimated duration <span aria-hidden="true">*</span></label>
          <div className="input-with-select">
            <input
              id="duration"
              max="365"
              min="1"
              name="duration"
              required
              type="number"
              aria-invalid={Boolean(errors.duration)}
              aria-describedby={errors.duration ? "duration-error" : undefined}
            />
            <select
              aria-label="Duration unit"
              id="durationUnit"
              name="durationUnit"
              aria-invalid={Boolean(errors.durationUnit)}
              aria-describedby={errors.durationUnit ? "durationUnit-error" : undefined}
            >
              <option value="day">Days</option>
              <option value="week">Weeks</option>
              <option value="month">Months</option>
            </select>
          </div>
          {errors.duration && <span className="field-error" id="duration-error">{errors.duration}</span>}
          {errors.durationUnit && <span className="field-error" id="durationUnit-error">{errors.durationUnit}</span>}
        </div>
        <div className="field full">
          <label htmlFor="message">What do you need? <span aria-hidden="true">*</span></label>
          <textarea
            id="message"
            maxLength={1200}
            minLength={10}
            name="message"
            required
            rows={4}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? "message-error" : "message-help"}
          />
          <span className="field-help" id="message-help">Include quantity, intended use, or delivery details if known.</span>
          {errors.message && <span className="field-error" id="message-error">{errors.message}</span>}
        </div>
      </div>

      <fieldset className="consent-group">
        <legend>Consent and privacy</legend>
        <label className="checkbox-row">
          <input
            id="sharingConsent"
            name="sharingConsent"
            type="checkbox"
            required
            aria-invalid={Boolean(errors.sharingConsent)}
            aria-describedby={errors.sharingConsent ? "sharingConsent-error" : undefined}
          />
          <span>I agree that my contact and project details may be shared with {supplier} so they can respond to this enquiry. <strong>Required</strong></span>
        </label>
        {errors.sharingConsent && <span className="field-error" id="sharingConsent-error">{errors.sharingConsent}</span>}
        <label className="checkbox-row">
          <input name="marketingConsent" type="checkbox" />
          <span>Send me optional product updates. This is separate from the enquiry and is not required.</span>
        </label>
      </fieldset>

      <p className="form-disclaimer">An enquiry does not reserve equipment or confirm availability, delivery, or final price.</p>
      {apiError && (
        <div className="workspace-card" role="alert" style={{ marginBottom: "12px" }}>
          <strong>Enquiry not confirmed</strong>
          <p>{apiError}</p>
        </div>
      )}
      <button className="button" disabled={isSubmitting} type="submit">
        {isSubmitting ? "Sending enquiry…" : "Send enquiry"}
      </button>
      <p className="visually-hidden" role="status" aria-live="polite">{isSubmitting ? "Sending enquiry" : ""}</p>
    </form>
  );
}
