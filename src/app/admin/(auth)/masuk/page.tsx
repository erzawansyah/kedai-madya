import { redirect } from "next/navigation";
import { getUser, safeNextPath } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: PageProps<"/admin/masuk">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNextPath(sp.next, "") || undefined : undefined;
  if (await getUser()) redirect(next ?? "/admin");
  return (
    <div className="card">
      <img src="/media/seed/logo.png" alt="Kedai Madya" width={64} height={64} style={{ borderRadius: "50%" }} />
      <h1>Dashboard Madya</h1>
      <p className="muted" style={{ marginTop: 0 }}>Masuk dengan akun yang diberikan pemilik kedai.</p>
      <LoginForm next={next} />
    </div>
  );
}
