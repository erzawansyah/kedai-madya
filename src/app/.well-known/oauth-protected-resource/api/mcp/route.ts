import { corsJson, preflight } from "@/lib/mcp/cors";
import { protectedResourceMetadata } from "@/lib/mcp/oauth";
import { originFromRequest } from "@/lib/mcp/origin";

/** Path-suffixed variant (RFC 9728 section 3.1): /.well-known/oauth-protected-resource/api/mcp */
export const dynamic = "force-dynamic";
export const GET = (req: Request) => corsJson(protectedResourceMetadata(originFromRequest(req)));
export const OPTIONS = () => preflight();
