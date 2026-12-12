import { isAIConfigured } from "@/lib/ai/server";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ configured: isAIConfigured() }, { headers: { "Cache-Control": "no-store" } });
}
