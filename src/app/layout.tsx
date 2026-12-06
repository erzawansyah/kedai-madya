import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Jost, Kalam } from "next/font/google";
import { getSettings } from "@/lib/content/read";
import "./globals.css";

// Brand fonts, exposed as CSS variables for both the public site and the dashboard.
const display = Big_Shoulders({ subsets: ["latin"], weight: ["700", "800", "900"], variable: "--font-display" });
const body = Jost({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-body" });
const hand = Kalam({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-hand" });

export async function generateMetadata(): Promise<Metadata> {
  const st = await getSettings();
  const base = process.env.SITE_URL ?? "http://localhost:3000";
  return {
    metadataBase: new URL(base),
    title: { default: `${st.site.name} · ${st.site.tagline}`, template: `%s · ${st.site.name}` },
    description: st.site.description,
    icons: { icon: "/media/seed/mug.png" },
  };
}

export const viewport: Viewport = { themeColor: "#26301f" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${display.variable} ${body.variable} ${hand.variable}`}>
      <body>{children}</body>
    </html>
  );
}
