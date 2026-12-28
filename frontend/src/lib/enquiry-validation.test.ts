import assert from "node:assert/strict";
import { test } from "node:test";
import { validateEnquiryInput } from "@/lib/enquiry-validation";

const validEnquiry = {
  listingId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  name: "  Jane Renter  ",
  phone: "+254700000000",
  email: "JANE@example.com",
  area: "Nairobi",
  startDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  duration: "3",
  durationUnit: "week",
  contactMethod: "phone",
  message: "Please confirm availability and delivery.",
  sharingConsent: true,
  marketingConsent: false,
};

test("validates and normalizes an enquiry request", () => {
  const result = validateEnquiryInput(validEnquiry);
  assert.ok(result.data);
  assert.equal(result.data.name, "Jane Renter");
  assert.equal(result.data.email, "jane@example.com");
  assert.equal(result.data.duration, 3);
  assert.equal(result.data.durationUnit, "week");
  assert.equal(result.data.marketingConsent, false);
});

test("rejects an enquiry without sharing consent or the selected contact detail", () => {
  const result = validateEnquiryInput({
    ...validEnquiry,
    phone: "",
    sharingConsent: false,
  });
  assert.equal(result.data, null);
  assert.ok(result.fieldErrors.phone);
  assert.ok(result.fieldErrors.sharingConsent);
});

test("rejects unsupported duration units and invalid listing identifiers", () => {
  const result = validateEnquiryInput({
    ...validEnquiry,
    listingId: "not-a-uuid",
    durationUnit: "year",
  });
  assert.equal(result.data, null);
  assert.ok(result.fieldErrors.listingId);
  assert.ok(result.fieldErrors.durationUnit);
});
