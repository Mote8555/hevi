export type SupplierInput = {
  businessName: string;
  businessDescription: string | null;
  businessPhone: string | null;
  businessEmail: string | null;
  physicalAddress: string | null;
  county: string | null;
  town: string | null;
};

export type ListingInput = {
  equipmentName: string;
  categoryId: string;
  inventoryType: "individual" | "quantity";
  quantity: number | null;
  brand: string | null;
  model: string | null;
  yearOfManufacture: number | null;
  equipmentDescription: string | null;
  condition: "new" | "excellent" | "good" | "fair" | "needs_repair" | null;
  title: string;
  description: string | null;
  hireRate: number;
  rateUnit: "hour" | "day" | "week" | "month";
  locationText: string | null;
  county: string | null;
  town: string | null;
  deliveryAvailable: boolean;
  operatorAvailable: boolean;
};

export type AdminEnquiryStatus = "new" | "viewed" | "responded" | "quoted" | "closed" | "spam";

type ValidationResult<T> = { value: T } | { error: string };

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function parseCondition(value: unknown): ListingInput["condition"] | undefined {
  switch (value) {
    case null:
    case "":
      return null;
    case "new":
    case "excellent":
    case "good":
    case "fair":
    case "needs_repair":
      return value;
    default:
      return undefined;
  }
}

function parseRateUnit(value: unknown): ListingInput["rateUnit"] | null {
  switch (value) {
    case "hour":
    case "day":
    case "week":
    case "month":
      return value;
    default:
      return null;
  }
}

function recordOf(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function text(value: unknown, maximum: number, required = false): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (!normalized) return required ? null : "";
  return normalized.length <= maximum ? normalized : null;
}

export function validateSupplierInput(value: unknown): ValidationResult<SupplierInput> {
  const row = recordOf(value);
  if (!row) return { error: "Enter valid supplier details." };

  const businessName = text(row.businessName, 160, true);
  const businessDescription = text(row.businessDescription ?? "", 2000);
  const businessPhone = text(row.businessPhone ?? "", 32);
  const businessEmail = text(row.businessEmail ?? "", 254);
  const physicalAddress = text(row.physicalAddress ?? "", 300);
  const county = text(row.county ?? "", 100);
  const town = text(row.town ?? "", 100);

  if (!businessName) return { error: "Enter a supplier name of 1 to 160 characters." };
  if (businessDescription === null || businessPhone === null || businessEmail === null
      || physicalAddress === null || county === null || town === null) {
    return { error: "One or more supplier fields are too long." };
  }
  if (businessEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail)) {
    return { error: "Enter a valid supplier email address." };
  }
  if (row.confirmSupplierVerified !== true) {
    return { error: "Confirm that the supplier is verified before creating it." };
  }

  return {
    value: {
      businessName,
      businessDescription: businessDescription || null,
      businessPhone: businessPhone || null,
      businessEmail: businessEmail ? businessEmail.toLowerCase() : null,
      physicalAddress: physicalAddress || null,
      county: county || null,
      town: town || null,
    },
  };
}

export function validateListingInput(value: unknown): ValidationResult<ListingInput> {
  const row = recordOf(value);
  if (!row) return { error: "Enter valid equipment and listing details." };

  const equipmentName = text(row.equipmentName, 160, true);
  const categoryId = text(row.categoryId, 36, true);
  const title = text(row.title, 180, true);
  const equipmentDescription = text(row.equipmentDescription ?? "", 4000);
  const description = text(row.description ?? "", 4000);
  const brand = text(row.brand ?? "", 100);
  const model = text(row.model ?? "", 100);
  const locationText = text(row.locationText ?? "", 250);
  const county = text(row.county ?? "", 100);
  const town = text(row.town ?? "", 100);
  const inventoryType = row.inventoryType;
  const rateUnit = parseRateUnit(row.rateUnit);
  const condition = parseCondition(row.condition);
  const rate = typeof row.hireRate === "number" ? row.hireRate : Number(row.hireRate);
  const year = row.yearOfManufacture === "" || row.yearOfManufacture === null
    ? null
    : Number(row.yearOfManufacture);
  const quantity = row.quantity === "" || row.quantity === null
    ? null
    : Number(row.quantity);

  if (!equipmentName || !title) return { error: "Enter an equipment name and listing title." };
  if (!categoryId || !uuidPattern.test(categoryId)) return { error: "Choose a valid equipment category." };
  if (!rateUnit) return { error: "Choose a valid hire-rate unit." };
  if (!Number.isFinite(rate) || rate <= 0 || rate > 1_000_000_000) {
    return { error: "Enter a hire rate greater than zero and no more than 1,000,000,000 KES." };
  }
  if (inventoryType !== "individual" && inventoryType !== "quantity") {
    return { error: "Choose an inventory type." };
  }
  if (inventoryType === "quantity"
      && (quantity === null || !Number.isInteger(quantity) || quantity < 1 || quantity > 100_000)) {
    return { error: "Enter an available quantity between 1 and 100,000." };
  }
  if (year !== null && (!Number.isInteger(year) || year < 1900 || year > 2200)) {
    return { error: "Enter a valid year of manufacture." };
  }
  if (condition === undefined) {
    return { error: "Choose a valid equipment condition." };
  }
  if (equipmentDescription === null || description === null || brand === null || model === null
      || locationText === null || county === null || town === null) {
    return { error: "One or more equipment or listing fields are too long." };
  }

  return {
    value: {
      equipmentName,
      categoryId,
      inventoryType,
      quantity: inventoryType === "quantity" ? quantity : null,
      brand: brand || null,
      model: model || null,
      yearOfManufacture: year,
      equipmentDescription: equipmentDescription || null,
      condition,
      title,
      description: description || null,
      hireRate: rate,
      rateUnit,
      locationText: locationText || null,
      county: county || null,
      town: town || null,
      deliveryAvailable: row.deliveryAvailable === true,
      operatorAvailable: row.operatorAvailable === true,
    },
  };
}

export function validateAdminEnquiryStatus(value: unknown): ValidationResult<AdminEnquiryStatus> {
  const row = recordOf(value);
  if (!row) return { error: "Submit a valid enquiry status." };

  switch (row.status) {
    case "new":
    case "viewed":
    case "responded":
    case "quoted":
    case "closed":
    case "spam":
      return { value: row.status };
    default:
      return { error: "Choose a valid enquiry status." };
  }
}

export function imageExtensionFor(bytes: Uint8Array): "jpg" | "png" | "webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes.length >= 8
      && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
      && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "png";
  if (bytes.length >= 12
      && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
      && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "webp";
  return null;
}
