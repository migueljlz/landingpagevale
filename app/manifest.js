import { SITE_NAME } from "@/lib/publicData";

const name = SITE_NAME.replace("❤️", "").trim();

// Para "Añadir a pantalla de inicio" en el celular
export default function manifest() {
  return {
    name,
    short_name: name,
    description: "Galería de chicas IA",
    lang: "es",
    start_url: "/",
    display: "standalone",
    background_color: "#070b16",
    theme_color: "#070b16",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
