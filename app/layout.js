import { Outfit } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SITE_URL } from "@/lib/site";
import PageMotion from "@/components/PageMotion";
import VisitPing from "@/components/VisitPing";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font" });
const SITE = process.env.NEXT_PUBLIC_SITE_NAME || "Muse Club ❤️";
const DESC = "Galería de chicas IA con sus canales de Telegram: las más activas, las más vistas y las nuevas, en un solo lugar.";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE,
  description: DESC,
  openGraph: { title: SITE, description: DESC, siteName: SITE, type: "website", locale: "es_MX" },
  twitter: { card: "summary_large_image", title: SITE, description: DESC },
};
export const viewport = { themeColor: "#070b16" };

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={outfit.variable}>
      <head><PageMotion /></head>
      <body>
        {children}
        <Analytics />
        <VisitPing />
      </body>
    </html>
  );
}
