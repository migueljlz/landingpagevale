import { SITE_NAME } from "@/lib/publicData";
import { SHORT_NAME } from "@/lib/site";

const name = SITE_NAME.replace("❤️", "").trim();

// Para "Añadir a pantalla de inicio" en el celular
export default function manifest() {
  return {
    name,
    short_name: SHORT_NAME,
    description: "Las amigas de Valeria, en un solo lugar",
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
