import { corsJson, preflight } from "@/lib/mcp/cors";
import { protectedResourceMetadata } from "@/lib/mcp/oauth";
import { originFromRequest } from "@/lib/mcp/origin";

/** RFC 9728 protected resource metadata for /api/mcp. */
export const dynamic = "force-dynamic";
export const GET = (req: Request) => corsJson(protectedResourceMetadata(originFromRequest(req)));
export const OPTIONS = () => preflight();
