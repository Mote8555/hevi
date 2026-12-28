export type EnquiryInput = {
  listingId: string;
  name: string;
  phone: string | null;
  email: string | null;
  area: string;
  startDate: string;
  duration: number;
  durationUnit: "day" | "week" | "month";
  contactMethod: "phone" | "email" | "whatsapp";
  message: string;
  sharingConsent: true;
  marketingConsent: boolean;
};

export type EnquiryFieldErrors = Partial<Record<
  | "listingId"
  | "name"
  | "phone"
  | "email"
  | "area"
  | "startDate"
  | "duration"
  | "durationUnit"
  | "contactMethod"
  | "message"
  | "sharingConsent"
  | "marketingConsent",
  string
>>;

type EnquiryValidation = { data: EnquiryInput; fieldErrors: EnquiryFieldErrors } | { data: null; fieldErrors: EnquiryFieldErrors };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateEnquiryInput(value: unknown): EnquiryValidation {
  const input = typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  const fieldErrors: EnquiryFieldErrors = {};
  const listingId = text(input.listingId);
  const name = text(input.name);
  const phoneText = text(input.phone);
  const emailText = text(input.email).toLowerCase();
  const area = text(input.area);
  const startDate = text(input.startDate);
  const message = text(input.message);
  const duration = typeof input.duration === "number" || typeof input.duration === "string"
    ? Number(input.duration)
    : Number.NaN;
  const durationUnit = input.durationUnit;
  const contactMethod = input.contactMethod;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(listingId)) {
    fieldErrors.listingId = "Choose a valid listing.";
  }
  if (name.length < 2 || name.length > 100) fieldErrors.name = "Enter a name between 2 and 100 characters.";
  if (phoneText.length > 30) fieldErrors.phone = "Phone number must be 30 characters or fewer.";
  if (emailText.length > 254 || (emailText && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailText))) {
    fieldErrors.email = "Enter a valid email address.";
  }
  if (contactMethod !== "phone" && contactMethod !== "email" && contactMethod !== "whatsapp") {
    fieldErrors.contactMethod = "Choose a valid contact method.";
  } else if (contactMethod === "email" ? !emailText : !phoneText) {
    fieldErrors[contactMethod === "email" ? "email" : "phone"] =
      contactMethod === "email" ? "An email address is required for this contact method." : "A phone number is required for this contact method.";
  }
  if (!area || area.length > 120) fieldErrors.area = "Enter a project area of 1 to 120 characters.";
  const parsedStartDate = /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? new Date(`${startDate}T00:00:00.000Z`) : null;
  const today = new Date().toISOString().slice(0, 10);
  if (!parsedStartDate || Number.isNaN(parsedStartDate.getTime()) || parsedStartDate.toISOString().slice(0, 10) !== startDate || startDate < today) {
    fieldErrors.startDate = "Choose a valid date that is today or later.";
  }
  if (!Number.isFinite(duration) || duration < 1 || duration > 365) fieldErrors.duration = "Enter a duration between 1 and 365.";
  if (durationUnit !== "day" && durationUnit !== "week" && durationUnit !== "month") {
    fieldErrors.durationUnit = "Choose a valid duration unit.";
  }
  if (message.length < 10 || message.length > 1200) fieldErrors.message = "Enter a message between 10 and 1,200 characters.";
  if (input.sharingConsent !== true) fieldErrors.sharingConsent = "Consent is required to share this enquiry.";
  if (typeof input.marketingConsent !== "boolean") fieldErrors.marketingConsent = "Choose whether to receive optional updates.";

  if (Object.keys(fieldErrors).length) return { data: null, fieldErrors };
  if (
    (contactMethod !== "phone" && contactMethod !== "email" && contactMethod !== "whatsapp")
    || (durationUnit !== "day" && durationUnit !== "week" && durationUnit !== "month")
    || typeof input.marketingConsent !== "boolean"
  ) {
    return { data: null, fieldErrors };
  }

  return {
    data: {
      listingId,
      name,
      phone: phoneText || null,
      email: emailText || null,
      area,
      startDate,
      duration,
      durationUnit,
      contactMethod,
      message,
      sharingConsent: true,
      marketingConsent: input.marketingConsent,
    },
    fieldErrors: {},
  };
}
