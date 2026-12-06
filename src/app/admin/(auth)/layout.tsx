import "../admin.css";
export const metadata = { title: "Masuk", robots: { index: false, follow: false } };
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="adm auth" style={{ display: "grid" }}>{children}</div>;
}
