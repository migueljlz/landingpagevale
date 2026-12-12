// Datos generales del visitante: aparato y lugar aproximado. No se guarda la IP ni nada que identifique a la persona.

// Bots y vistas previas de links. "telegram" a secas NO va aquí: el navegador de la app de Telegram en Android
// lo lleva en su nombre y son personas reales (el robot de Telegram se llama "TelegramBot" y ya cae en "bot").
export const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|discord|curl|wget|python|headless|lighthouse/i;

// touch: la pantalla es táctil (lo dice el navegador). Hace falta porque el iPad se presenta como una Mac.
export const deviceOf = (ua, touch) =>
  /Mobi|Android|iPhone|iPad|iPod/i.test(ua) || (touch && /Macintosh/.test(ua)) ? "mobile" : "desktop";

// Vercel añade el país y la ciudad (según la IP) a cada petición; en local no existen
export function placeOf(headers) {
  const cc = (headers.get("x-vercel-ip-country") || "").toUpperCase();
  const country = /^[A-Z]{2}$/.test(cc) ? cc : "";
  let city = headers.get("x-vercel-ip-city") || "";
  try { city = decodeURIComponent(city); } catch {}
  return { country, city: country ? city.trim().slice(0, 60) : "" };
}
