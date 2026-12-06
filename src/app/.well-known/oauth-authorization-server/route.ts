import { corsJson, preflight } from "@/lib/mcp/cors";
import { authorizationServerMetadata } from "@/lib/mcp/oauth";
import { originFromRequest } from "@/lib/mcp/origin";

/** RFC 8414 authorization server metadata. */
export const dynamic = "force-dynamic";
export const GET = (req: Request) => corsJson(authorizationServerMetadata(originFromRequest(req)));
export const OPTIONS = () => preflight();
