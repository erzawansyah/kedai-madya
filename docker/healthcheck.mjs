// Docker HEALTHCHECK without curl: the slim image only has node.
const port = process.env.PORT ?? "3000";
try {
  const res = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(4000), redirect: "manual" });
  process.exit(res.status < 500 ? 0 : 1);
} catch {
  process.exit(1);
}
