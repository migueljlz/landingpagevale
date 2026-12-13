// Dirección pública del sitio (links compartidos, sitemap y robots)
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
// Nombre corto: el que sale debajo del ícono al añadir el sitio a la pantalla de inicio (uno largo se corta)
export const SHORT_NAME = "Club Valeria";
