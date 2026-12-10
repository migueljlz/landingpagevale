import { Outfit } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font" });
const SITE = process.env.NEXT_PUBLIC_SITE_NAME || "Muse Club ❤️";
// Dirección pública del sitio (para que los links compartidos muestren su imagen)
const URL_BASE =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
const DESC = "Galería de chicas IA con sus canales de Telegram: las más activas, las más vistas y las nuevas, en un solo lugar.";

export const metadata = {
  metadataBase: new URL(URL_BASE),
  title: SITE,
  description: DESC,
  openGraph: { title: SITE, description: DESC, siteName: SITE, type: "website", locale: "es_MX" },
  twitter: { card: "summary_large_image", title: SITE, description: DESC },
};
export const viewport = { themeColor: "#070b16" };

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={outfit.variable}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
