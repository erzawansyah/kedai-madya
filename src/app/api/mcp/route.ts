import { handleMcpRequest } from "@/lib/mcp/server";
import { preflight } from "@/lib/mcp/cors";

/* Remote MCP endpoint (Streamable HTTP, stateless, JSON responses).
 * Auth: Bearer token (personal access token from /admin/agent, or an OAuth access token). */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = (req: Request) => handleMcpRequest(req);
export const GET = (req: Request) => handleMcpRequest(req);
export const DELETE = (req: Request) => handleMcpRequest(req);
export const OPTIONS = () => preflight();
