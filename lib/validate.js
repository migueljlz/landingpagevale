import { UserError } from "./errors";

const str = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : null;
};

export function cleanProfile(body) {
  const name = str(body.name, 60);
  const telegram = str(body.telegram, 300);
  const image = str(body.image, 500);
  const cover = str(body.cover, 500);
  const okImg = (u) => u.startsWith("/uploads/") || u === "/placeholder.svg" || u.startsWith("https://");
  if (!name) throw new UserError("El nombre es obligatorio");
  let url;
  try { url = new URL(telegram); } catch { throw new UserError("La URL de Telegram no es válida"); }
  if (url.protocol !== "https:") throw new UserError("La URL debe empezar con https://");
  if (!image || !okImg(image)) throw new UserError("Sube una imagen");
  if (cover && !okImg(cover)) throw new UserError("Foto adicional no válida");
  const tags = (Array.isArray(body.tags) ? body.tags : String(body.tags || "").split(","))
    .map((t) => str(t, 24).toLowerCase()).filter(Boolean).slice(0, 8);
  return {
    name,
    telegram: url.toString(),
    image,
    cover,
    bio: str(body.bio, 300),
    age: num(body.age, 18, 99),
    heightCm: num(body.heightCm, 120, 220),
    country: str(body.country, 2).toUpperCase(),
    tags,
    members: str(body.members, 12),
    photos: num(body.photos, 0, 100000),
    access: body.access === "vip" ? "vip" : "free",
    featured: Boolean(body.featured),
    hidden: Boolean(body.hidden),
    showInactive: Boolean(body.showInactive),
    notDuplicate: Boolean(body.notDuplicate),
  };
}
