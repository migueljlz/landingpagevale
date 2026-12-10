// Sección Patreon: lee nombre, frase, descripción y foto de la página pública de cada creadora.
//  - Link nuevo        → se lee la página y se publica
//  - Revisión          → se actualizan los datos (nombre, descripción y foto solo si no los editaste a mano)
//  - Página que no existe (404) → se marca como "link roto" y deja de mostrarse hasta que vuelva a funcionar
import crypto from "crypto";
import { getPatreons, savePatreons, saveImage, deleteImage } from "./store";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";

// "patreon.com/cw/Nombre", "https://www.patreon.com/c/Nombre/posts"… → "Nombre"
export function vanityFromLink(link) {
  let u;
  try { u = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`); } catch { return null; }
  if (!/^(www\.)?patreon\.com$/i.test(u.hostname)) return null;
  const parts = u.pathname.split("/").filter(Boolean);
  const v = ["cw", "c"].includes(parts[0]?.toLowerCase()) ? parts[1] : parts[0];
  return /^[\w.-]{2,64}$/.test(v || "") ? v : null;
}

const decode = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const plain = (html) => decode(String(html || "").replace(/<br\s*\/?>|<\/p>/gi, "\n").replace(/<[^>]+>/g, "")).replace(/\n{3,}/g, "\n\n").trim();

// Lee la página. Devuelve { state: "ok", ...datos } · { state: "broken", error } · { state: "error", error }
export async function fetchPatreon(vanity) {
  let r;
  try {
    r = await fetch(`https://www.patreon.com/${encodeURIComponent(vanity)}`, {
      headers: { "user-agent": UA, "accept-language": "es,en;q=0.8" },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    return { state: "error", error: "No se pudo conectar con Patreon" };
  }
  if (r.status === 404 || r.status === 410) return { state: "broken", error: "La página no existe (404)" };
  if (!r.ok) return { state: "error", error: `Patreon respondió ${r.status} (se reintentará)` };
  const html = await r.text();

  // Los datos vienen dentro del HTML en bloques self.__next_f.push([1,"…"])
  let text = "";
  for (const m of html.matchAll(/self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g)) {
    try { const a = JSON.parse(m[1]); if (typeof a[1] === "string") text += a[1]; } catch {}
  }
  const str = (k) => {
    const m = text.match(new RegExp(`"${k}":"((?:[^"\\\\]|\\\\.)*)"`));
    if (!m) return "";
    try { const v = JSON.parse(`"${m[1]}"`); return v.startsWith("$") ? "" : v; } catch { return ""; }
  };
  const campaignId = str("campaignId");
  if (!campaignId) return { state: "broken", error: "No es una página de creadora o fue eliminada" };

  const ogTitle = decode(html.match(/<meta property="og:title" content="([^"]*)"/)?.[1] || "");
  const crumb = html.match(/"position":2,"name":"((?:[^"\\]|\\.)*)"/)?.[1];
  let name = "";
  try { name = crumb ? JSON.parse(`"${crumb}"`) : ""; } catch {}
  name = (name || ogTitle.split(" — ")[0] || vanity).trim();
  const tagline = plain(str("creationName"));
  const about = plain(str("summary"));
  const avatar = text.match(/"avatarPhotoImageUrls":\{"original":"([^"]+)"/)?.[1] || "";
  return {
    state: "ok",
    campaignId,
    vanity: str("vanity") || vanity,
    name: name.slice(0, 60),
    tagline: tagline.slice(0, 120),
    about: about.slice(0, 600),
    avatar: avatar.startsWith("https://") && /\.patreonusercontent\.com$/.test(new URL(avatar).hostname) ? avatar : "",
    nsfw: /"isNsfw":true/.test(text),
  };
}

// Descarga la foto y la guarda reducida (WebP 800 px) en el almacenamiento del sitio:
// los links de Patreon caducan, así que no se enlazan directamente.
async function storeAvatar(url) {
  if (!url) return null;
  try {
    const r = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return null;
    const sharp = (await import("sharp")).default;
    const buf = await sharp(Buffer.from(await r.arrayBuffer())).rotate().resize(800, 800, { fit: "cover", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
    return await saveImage(new File([buf], "patreon.webp", { type: "image/webp" }));
  } catch {
    return null;
  }
}

const descOf = (d) => d.about || d.tagline || "";

// Aplica los datos leídos a una entrada (sin pisar lo que editaste a mano)
async function apply(entry, d) {
  const now = new Date().toISOString();
  if (d.state !== "ok") {
    // Un error pasajero no marca el link como roto; un 404 sí
    entry.status = { state: d.state === "broken" ? "broken" : entry.status?.state === "broken" ? "broken" : "error", error: d.error, checkedAt: now };
    return entry;
  }
  const prev = entry.pt || {};
  if (!entry.name || entry.name === prev.name) entry.name = d.name;
  if (!entry.bio || entry.bio === prev.bio) entry.bio = descOf(d);
  if (!entry.tagline || entry.tagline === prev.tagline) entry.tagline = d.tagline;
  let image = prev.image || null;
  // Foto nueva solo si cambió en Patreon y no pusiste otra a mano
  const avatarKey = d.avatar.split("?")[0];
  if (avatarKey && avatarKey !== prev.avatarKey) {
    const saved = await storeAvatar(d.avatar);
    if (saved) {
      const old = prev.image;
      if (!entry.image || entry.image === old) entry.image = saved;
      if (old && old !== entry.image) await deleteImage(old); // la foto anterior de Patreon ya no se usa
      image = saved;
    }
  }
  entry.url = `https://www.patreon.com/${d.vanity}`;
  entry.nsfw = d.nsfw;
  entry.pt = { campaignId: d.campaignId, vanity: d.vanity, name: d.name, bio: descOf(d), tagline: d.tagline, image, avatarKey: image ? avatarKey : prev.avatarKey };
  entry.status = { state: "ok", checkedAt: now };
  return entry;
}

// Añade uno o varios links (uno por línea). Devuelve { added, skipped }
export async function addPatreons(text) {
  const links = String(text || "").split(/[\s,]+/).filter(Boolean);
  const list = await getPatreons();
  const known = new Set(list.map((p) => p.vanity.toLowerCase()));
  const added = [], skipped = [];
  for (const link of links) {
    const vanity = vanityFromLink(link);
    if (!vanity) { skipped.push(`${link} (no es un link de Patreon)`); continue; }
    if (known.has(vanity.toLowerCase())) { skipped.push(`${vanity} (ya está)`); continue; }
    known.add(vanity.toLowerCase());
    const entry = {
      id: `pt${crypto.randomBytes(4).toString("hex")}`,
      vanity, url: `https://www.patreon.com/${vanity}`,
      name: "", tagline: "", bio: "", image: "", country: "", tags: [],
      featured: false, hidden: false, createdAt: new Date().toISOString(),
      status: { state: "pending" },
    };
    list.push(entry);
    added.push(entry);
  }
  await savePatreons(list);
  return { added, skipped };
}

// Vuelve a leer UNA página y guarda el resultado (el admin lo llama una por una para mostrar el avance)
export async function refreshPatreon(id) {
  const entry = (await getPatreons()).find((p) => p.id === id);
  if (!entry) throw new Error("Ese Patreon ya no existe");
  const d = await fetchPatreon(entry.vanity);
  if (d.state === "ok" && d.vanity.toLowerCase() !== entry.vanity.toLowerCase()) entry.vanity = d.vanity;
  await apply(entry, d);
  // Guarda sobre la lista actual, por si cambió algo mientras se leía la página
  const fresh = await getPatreons();
  const i = fresh.findIndex((p) => p.id === id);
  if (i === -1) return null;
  const keep = fresh[i];
  fresh[i] = { ...keep, ...pick(entry, ["name", "bio", "tagline", "image", "url", "vanity", "nsfw", "pt", "status"]) };
  await savePatreons(fresh);
  return fresh[i];
}

// Para el cron diario: revisa todas, empezando por las que llevan más tiempo sin revisar
export async function refreshAllPatreons(budgetMs = 200_000) {
  const started = Date.now();
  const order = (await getPatreons()).sort((a, b) => new Date(a.status?.checkedAt || 0) - new Date(b.status?.checkedAt || 0));
  const report = { checked: 0, broken: [], errors: 0 };
  for (const p of order) {
    if (Date.now() - started > budgetMs) break;
    const r = await refreshPatreon(p.id).catch(() => null);
    report.checked++;
    if (r?.status?.state === "broken") report.broken.push(r.name || r.vanity);
    if (r?.status?.state === "error") report.errors++;
    await new Promise((res) => setTimeout(res, 800)); // sin prisa, para no saturar a Patreon
  }
  return report;
}

const pick = (o, keys) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));

// Cambios a mano desde el admin
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export async function updatePatreon(id, body) {
  const list = await getPatreons();
  const i = list.findIndex((p) => p.id === id);
  if (i === -1) return null;
  const old = list[i];
  const image = str(body.image, 500);
  if (image && !(image.startsWith("/uploads/") || image.startsWith("https://"))) throw new Error("Foto no válida");
  const name = str(body.name, 60);
  if (!name) throw new Error("El nombre es obligatorio");
  list[i] = {
    ...old,
    name,
    tagline: str(body.tagline, 120),
    bio: str(body.bio, 600),
    image: image || old.image,
    country: str(body.country, 2).toUpperCase(),
    tags: (Array.isArray(body.tags) ? body.tags : String(body.tags || "").split(","))
      .map((t) => str(t, 24).toLowerCase()).filter(Boolean).slice(0, 8),
    featured: Boolean(body.featured),
    hidden: Boolean(body.hidden),
  };
  await savePatreons(list);
  // Foto subida a mano que reemplaza a otra también subida a mano → se borra la vieja
  if (old.image && old.image !== list[i].image && old.image !== old.pt?.image) await deleteImage(old.image);
  return list[i];
}

export async function deletePatreon(id) {
  const list = await getPatreons();
  const p = list.find((x) => x.id === id);
  if (!p) return false;
  await savePatreons(list.filter((x) => x.id !== id));
  for (const img of new Set([p.image, p.pt?.image].filter(Boolean))) await deleteImage(img);
  return true;
}
