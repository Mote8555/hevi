import { getPublishedListings } from "@/lib/catalogue-data";

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  try {
    const listings = await getPublishedListings({
      query: searchParams.get("q") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      county: searchParams.get("county") ?? undefined,
    });
    return Response.json({ listings });
  } catch (error) {
    console.error("GET /api/listings failed:", error);
    return Response.json({ error: "Unable to load listings." }, { status: 500 });
  }
}
