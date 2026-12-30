import assert from "node:assert/strict";
import test from "node:test";
import {
  imageExtensionFor,
  validateAdminEnquiryStatus,
  validateListingInput,
  validateSupplierInput,
} from "./admin-validation";

test("requires explicit supplier verification before creating a supplier", () => {
  const input = {
    businessName: "Verified Hire Ltd",
    businessEmail: "INFO@EXAMPLE.COM",
    confirmSupplierVerified: true,
  };
  const result = validateSupplierInput(input);

  assert.ok("value" in result);
  if ("value" in result) {
    assert.equal(result.value.businessEmail, "info@example.com");
  }
  assert.ok("error" in validateSupplierInput({ ...input, confirmSupplierVerified: false }));
});

test("accepts valid listing data and rejects invalid rate or category values", () => {
  const input = {
    equipmentName: "Excavator",
    categoryId: "11111111-1111-4111-8111-111111111111",
    inventoryType: "quantity",
    quantity: "2",
    yearOfManufacture: "",
    condition: "good",
    title: "Excavator for hire",
    hireRate: "2500.50",
    rateUnit: "day",
    deliveryAvailable: true,
  };
  const result = validateListingInput(input);

  assert.ok("value" in result);
  if ("value" in result) {
    assert.equal(result.value.quantity, 2);
    assert.equal(result.value.hireRate, 2500.5);
    assert.equal(result.value.deliveryAvailable, true);
  }
  assert.ok("error" in validateListingInput({ ...input, hireRate: "0" }));
  assert.ok("error" in validateListingInput({ ...input, categoryId: "not-a-uuid" }));
});

test("accepts supported enquiry statuses and rejects invalid status updates", () => {
  assert.deepEqual(validateAdminEnquiryStatus({ status: "closed" }), { value: "closed" });
  assert.deepEqual(validateAdminEnquiryStatus({ status: "spam" }), { value: "spam" });
  assert.ok("error" in validateAdminEnquiryStatus({ status: "finished" }));
  assert.ok("error" in validateAdminEnquiryStatus(null));
});

test("accepts only recognized JPEG, PNG, and WebP file signatures", () => {
  assert.equal(imageExtensionFor(Uint8Array.from([0xff, 0xd8, 0xff, 0x00])), "jpg");
  assert.equal(imageExtensionFor(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "png");
  assert.equal(imageExtensionFor(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), "webp");
  assert.equal(imageExtensionFor(Uint8Array.from([0x3c, 0x73, 0x76, 0x67])), null);
});
