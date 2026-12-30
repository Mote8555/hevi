export type AdminListingSummary = {
  id: string;
  title: string;
  status: string;
  hireRate: string;
  rateUnit: string;
  county: string | null;
  town: string | null;
};

export type AdminEquipmentSummary = {
  id: string;
  equipmentName: string;
  categoryName: string;
  inventoryType: "individual" | "quantity";
  brand: string | null;
  model: string | null;
  yearOfManufacture: number | null;
  condition: string | null;
  quantityTotal: number | null;
  quantityAvailable: number | null;
  listings: AdminListingSummary[];
};

export type AdminEnquirySummary = {
  id: string;
  listingTitle: string;
  equipmentName: string;
  contactName: string;
  contactPhone: string | null;
  contactEmail: string | null;
  projectLocation: string | null;
  message: string;
  requestedStartDate: string | null;
  requestedDuration: string | null;
  requestedDurationUnit: string | null;
  preferredContactMethod: string;
  status: "new" | "viewed" | "responded" | "quoted" | "closed" | "spam";
  createdAt: string;
};

export type AdminSupplierSummary = {
  id: string;
  businessName: string;
  verificationStatus: "pending" | "verified" | "rejected" | "suspended";
  businessEmail: string | null;
  businessPhone: string | null;
  county: string | null;
  town: string | null;
  listingCount: number;
  equipment: AdminEquipmentSummary[];
  enquiries: AdminEnquirySummary[];
};
