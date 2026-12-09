import { Outfit } from "next/font/google";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font" });
const SITE = process.env.NEXT_PUBLIC_SITE_NAME || "Muse Club ❤️";

export const metadata = {
  title: SITE,
  description: "Galería de chicas IA con sus canales de Telegram.",
};
export const viewport = { themeColor: "#070b16" };

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={outfit.variable}>
      <body>{children}</body>
    </html>
  );
}
