import { isAIConfigured } from "@/lib/ai/server";
import { verificationEnabled } from "@/lib/ai/session";

export const dynamic = "force-dynamic";

export function GET() {
  const serverKey = isAIConfigured();
  const byokAllowed = true;
  return Response.json(
    { configured: serverKey || byokAllowed, serverKey, verification: verificationEnabled(), byokAllowed },
    { headers: { "Cache-Control": "no-store" } },
  );
}
