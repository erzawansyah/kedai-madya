import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { userFromBearer } from "@/lib/auth";
import { CONTENT_TOOLS, runContentTool, type ToolContext } from "@/lib/tools/content-tools";
import { withCors } from "./cors";
import { originFromRequest, resourceMetadataUrl } from "./origin";

const INSTRUCTIONS = `Server ini menghubungkan kamu ke CMS situs Kedai Madya, kedai kopi komunitas di Tegalgondo, Kota Batu.
Kamu bisa membaca dan menyiapkan perubahan untuk menu, produk kopi, blog, agenda, galeri, ulasan, dan rak buku.

Aturan penting:
- Semua penulisan (create_content, update_content, delete_content, add_image_from_url) hanya menjadi DRAF di sebuah changeset. Tidak ada yang langsung tayang. Admin kedai meninjau dan menyetujuinya di dashboard (/admin/perubahan).
- Panggil describe_content dulu untuk melihat kolom dan aturan tiap jenis konten sebelum membuat atau mengubah data. Pakai list_content / get_content untuk mendapatkan id.
- Tulis dalam bahasa Indonesia yang santai dan sopan. Jangan mengarang fakta: harga, jam buka, ulasan, dan testimoni harus berasal dari data yang ada atau dari pengguna.
- Gambar buatan AI wajib aiGenerated=true dan alt diawali "Ilustrasi: ".
- Info kedai (alamat, jam, WA) dan akun pengguna tidak bisa diubah lewat sini.
- Setelah selesai, panggil submit_for_review dengan judul dan ringkasan singkat, lalu berikan tautan peninjauan ke pengguna.`;

/** Build a fresh MCP server bound to one authenticated caller. Stateless: one per HTTP request. */
export function buildMcpServer(ctx: ToolContext): McpServer {
  const server = new McpServer({ name: "kedai-madya", title: "Kedai Madya CMS", version: "1.0.0" }, { instructions: INSTRUCTIONS });
  for (const t of CONTENT_TOOLS) {
    server.registerTool(
      t.name,
      {
        title: t.title,
        description: t.description,
        inputSchema: t.shape,
        annotations: {
          title: t.title,
          readOnlyHint: t.readOnly,
          destructiveHint: !t.readOnly && t.name.startsWith("delete"),
          idempotentHint: t.readOnly,
          openWorldHint: t.name === "add_image_from_url",
        },
      },
      async (args: unknown) => {
        // The tool context is mutated by changesetFor; give each call its own copy of the base context.
        const r = await runContentTool(t.name, args, { ...ctx });
        return { content: [{ type: "text" as const, text: r.text }], isError: r.isError ?? false };
      },
    );
  }
  return server;
}

function unauthorized(origin: string, error?: "invalid_token") {
  const params = [`resource_metadata="${resourceMetadataUrl(origin)}"`];
  if (error) params.unshift(`error="${error}", error_description="Token tidak valid atau sudah kedaluwarsa"`);
  return withCors(
    Response.json(
      { jsonrpc: "2.0", error: { code: -32001, message: "Butuh login. Hubungkan lewat OAuth atau kirim header Authorization: Bearer <token>." }, id: null },
      { status: 401, headers: { "WWW-Authenticate": `Bearer ${params.join(", ")}` } },
    ),
  );
}

/** Ensure POST requests advertise both content types the transport insists on (some clients send only JSON). */
function normalizeAccept(req: Request): Request {
  if (req.method !== "POST") return req;
  const accept = req.headers.get("accept") ?? "";
  if (accept.includes("application/json") && accept.includes("text/event-stream")) return req;
  const headers = new Headers(req.headers);
  headers.set("accept", "application/json, text/event-stream");
  return new Request(req, { headers });
}

/** Full request handler for /api/mcp (exported for tests). */
export async function handleMcpRequest(req: Request): Promise<Response> {
  const origin = originFromRequest(req);
  const auth = req.headers.get("authorization");
  if (!auth) return unauthorized(origin);
  const user = await userFromBearer(auth);
  if (!user) return unauthorized(origin, "invalid_token");

  // Stateless server: no standalone SSE stream and no sessions to delete.
  if (req.method !== "POST") {
    return withCors(Response.json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed." }, id: null }, { status: 405, headers: { Allow: "POST, OPTIONS" } }));
  }

  const ctx: ToolContext = { source: "mcp", client: user.tokenName, userId: user.id, userName: user.name, baseUrl: origin };
  const server = buildMcpServer(ctx);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  try {
    await server.connect(transport);
    const res = await transport.handleRequest(normalizeAccept(req));
    return withCors(res);
  } catch (e) {
    console.error("[mcp] request failed:", (e as Error).message);
    return withCors(Response.json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null }, { status: 500 }));
  } finally {
    // JSON response mode has fully resolved the body by now; release the per-request server.
    void transport.close().catch(() => {});
    void server.close().catch(() => {});
  }
}
