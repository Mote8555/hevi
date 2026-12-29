export type EquipmentCategory = {
  slug: string;
  name: string;
  description: string;
  image: string;
  imageAlt: string;
};

export type EquipmentListing = {
  id: string;
  slug: string;
  category: string;
  categoryName: string;
  title: string;
  description: string;
  supplier: string;
  county: string;
  town: string;
  rateKes: number;
  rateUnit: "hour" | "day" | "week" | "month";
  condition: string | null;
  deliveryAvailable: boolean;
  operatorAvailable: boolean;
  image: string;
  imageAlt: string;
  imageSource: "supplier" | "category";
};

const categoryImages: Record<string, { image: string; imageAlt: string }> = {
  "heavy-construction-machinery": {
    image: "https://images.unsplash.com/photo-1768085091650-e8e89ef57b76?q=80&w=1100&auto=format&fit=crop",
    imageAlt: "Excavator at a construction site",
  },
  "concrete-equipment": {
    image: "https://images.unsplash.com/photo-1714562601537-59d75f2e7d3d?w=1000&auto=format&fit=crop&q=75",
    imageAlt: "Concrete mixer at a construction site",
  },
  "power-tools": {
    image: "https://images.unsplash.com/photo-1689935421853-cb23a0bc92e4?q=80&w=1000&auto=format&fit=crop",
    imageAlt: "Power drill",
  },
  "surveying-measuring-equipment": {
    image: "https://plus.unsplash.com/premium_photo-1683134342961-182d4ba368cb?w=1000&auto=format&fit=crop&q=75",
    imageAlt: "Surveying equipment on a tripod",
  },
  "generators-site-utilities": {
    image: "https://images.unsplash.com/photo-1658260867231-535a1f7c98b9?w=1000&auto=format&fit=crop&q=75",
    imageAlt: "Portable generator",
  },
  "road-construction-equipment": {
    image: "https://images.unsplash.com/photo-1783753444815-6ab77f9a2abc?q=80&w=1000&auto=format&fit=crop",
    imageAlt: "Road construction machinery",
  },
  "cutting-drilling-equipment": {
    image: "https://images.unsplash.com/photo-1524391797008-b14d75fc6d42?q=80&w=1000&auto=format&fit=crop",
    imageAlt: "Concrete drilling equipment",
  },
};

export const equipmentCategorySlides = Object.values(categoryImages);

export function categoryPresentation(slug: string): { image: string; imageAlt: string } {
  return categoryImages[slug] ?? categoryImages["heavy-construction-machinery"];
}

export function formatKes(amount: number): string {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(amount);
}
