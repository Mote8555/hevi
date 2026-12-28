import { getPublishedListingBySlug } from "@/lib/catalogue-data";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const listing = await getPublishedListingBySlug(slug);
    return listing
      ? Response.json({ listing })
      : Response.json({ error: "Listing not found." }, { status: 404 });
  } catch (error) {
    console.error("GET /api/listings/[slug] failed:", error);
    return Response.json({ error: "Unable to load this listing." }, { status: 500 });
  }
}
