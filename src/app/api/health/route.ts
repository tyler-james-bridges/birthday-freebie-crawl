import { REGISTRY } from "@/lib/registry";

export async function GET(): Promise<Response> {
  return Response.json({
    status: "healthy",
    service: "birthday-freebie-crawl",
    brands: REGISTRY.length,
  });
}
