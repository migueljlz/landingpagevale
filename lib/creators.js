// Secciones de creadoras de otras plataformas (Patreon, Fanvue, TikTok): se leen nombre, descripción y foto
// de la página pública de cada una. Instagram no muestra nada sin iniciar sesión: nombre y foto se ponen a mano.
//  - Link nuevo        → se lee la página y se publica
//  - Revisión          → se actualizan los datos (nombre, descripción y foto solo si no los editaste a mano)
//  - Página que no existe (404) → se marca como "link roto" y deja de mostrarse hasta que vuelva a funcionar
import crypto from "crypto";
import { UserError, logError } from "./errors";
import { getCreators, saveCreators, saveImage, deleteImage, CREATOR_PLATFORMS, CREATOR_PREFIX } from "./store";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";

const decode = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const plain = (html) => decode(String(html || "").replace(/<br\s*\/?>|<\/p>/gi, "\n").replace(/<[^>]+>/g, "")).replace(/﻿/g, "").replace(/\n{3,}/g, "\n\n").trim();
const parseUrl = (link) => {
  try { return new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`); } catch { return null; }
};
const okHandle = (v) => (/^[\w.-]{2,64}$/.test(v || "") ? v : null);

async function getPage(url) {
  let r;
  try {
    r = await fetch(url, {
      headers: { "user-agent": UA, "accept-language": "es,en;q=0.8" },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return { error: { state: "error", error: "No se pudo conectar" } };
  }
  if (r.status === 404 || r.status === 410) return { error: { state: "broken", error: "La página no existe (404)" } };
  if (!r.ok) return { error: { state: "error", error: `Respondió ${r.status} (se reintentará)` } };
  return { html: await r.text() };
}

/* ---------- Patreon ---------- */
async function readPatreon(vanity) {
  const { html, error } = await getPage(`https://www.patreon.com/${encodeURIComponent(vanity)}`);
  if (error) return error;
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
  return {
    state: "ok",
    sourceId: campaignId,
    handle: str("vanity") || vanity,
    name: (name || ogTitle.split(" — ")[0] || vanity).trim(),
    tagline: plain(str("creationName")),
    about: plain(str("summary")),
    posts: Number(text.match(/"num_posts":(\d+)/)?.[1] ?? NaN),
    avatar: text.match(/"avatarPhotoImageUrls":\{"original":"([^"]+)"/)?.[1] || "",
  };
}

/* ---------- Fanvue ---------- */
async function readFanvue(handle) {
  const { html, error } = await getPage(`https://www.fanvue.com/${encodeURIComponent(handle)}`);
  if (error) return error;
  let data = null;
  try {
    const next = JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1] || "{}");
    const queries = next?.props?.pageProps?.trpcState?.json?.queries || [];
    data = queries.map((q) => q?.state?.data).find((d) => d?.handle && d.handle.toLowerCase() === handle.toLowerCase());
  } catch {}
  if (!data) return { state: "broken", error: "No es una página de creadora o fue eliminada" };
  return {
    state: "ok",
    sourceId: data.uuid || data.handle,
    handle: data.handle,
    name: (data.displayName || data.handle).trim(),
    tagline: "",
    about: plain(data.bio),
    likes: Number(data.agg_like_count ?? NaN), // Fanvue no dice cuántas publicaciones tiene
    avatar: data.avatarUri?.url || data.avatarUriSm?.url2x || "",
  };
}

/* ---------- TikTok ---------- */
async function readTiktok(handle) {
  const { html, error } = await getPage(`https://www.tiktok.com/@${encodeURIComponent(handle)}`);
  if (error) return error;
  let detail = null;
  try {
    detail = JSON.parse(html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/)?.[1] || "{}").__DEFAULT_SCOPE__?.["webapp.user-detail"];
  } catch {}
  // 10202 y 10221: la cuenta no existe. Cualquier otra respuesta sin datos (p. ej. un captcha) es pasajera.
  if ([10202, 10221].includes(detail?.statusCode)) return { state: "broken", error: "La cuenta no existe o fue eliminada" };
  const u = detail?.userInfo?.user;
  if (!u?.uniqueId) return { state: "error", error: "TikTok no mostró los datos (se reintentará)" };
  const avatar = u.avatarLarger || u.avatarMedium || "";
  return {
    state: "ok",
    sourceId: u.id,
    handle: u.uniqueId,
    name: (u.nickname || u.uniqueId).trim(),
    tagline: "",
    about: plain(u.signature),
    avatar,
    // El servidor de la foto cambia en cada lectura; lo que identifica a la foto es el nombre del archivo
    avatarKey: avatar.split("?")[0].split("/").pop().split("~")[0],
  };
}

// Cada plataforma: cómo reconocer el link, cómo formar la URL limpia y cómo leer la página
export const PLATFORMS = {
  patreon: {
    label: "Patreon",
    handleFromLink(link) {
      const u = parseUrl(link);
      if (!u || !/^(www\.)?patreon\.com$/i.test(u.hostname)) return null;
      const parts = u.pathname.split("/").filter(Boolean);
      return okHandle(["cw", "c"].includes(parts[0]?.toLowerCase()) ? parts[1] : parts[0]);
    },
    url: (h) => `https://www.patreon.com/${h}`,
    read: readPatreon,
    imageHost: /\.patreonusercontent\.com$/,
  },
  fanvue: {
    label: "Fanvue",
    // "https://www.fanvue.com/usuario?free_trial=…" → "usuario" (se quita todo lo que va después de ?)
    handleFromLink(link) {
      const u = parseUrl(link);
      if (!u || !/^(www\.)?fanvue\.com$/i.test(u.hostname)) return null;
      return okHandle(u.pathname.split("/").filter(Boolean)[0]);
    },
    url: (h) => `https://www.fanvue.com/${h}`,
    read: readFanvue,
    imageHost: /(^|\.)fanvue\.com$/,
  },
  tiktok: {
    label: "TikTok",
    at: true, // también se acepta "@usuario" sin link
    handleFromLink(link) {
      const u = parseUrl(link);
      if (!u || !/^(www\.|m\.)?tiktok\.com$/i.test(u.hostname)) return null;
      return okHandle(u.pathname.match(/^\/@([^/]+)/)?.[1]);
    },
    url: (h) => `https://www.tiktok.com/@${h}`,
    read: readTiktok,
    imageHost: /(^|\.)tiktokcdn(-\w+)?\.com$/,
  },
  instagram: {
    label: "Instagram",
    at: true,
    manual: true, // no se puede leer: el nombre va en la lista y la foto se sube en el admin
    handleFromLink(link) {
      const u = parseUrl(link);
      if (!u || !/^(www\.|m\.)?instagram\.com$/i.test(u.hostname)) return null;
      const h = u.pathname.split("/").filter(Boolean)[0];
      return ["p", "reel", "reels", "stories", "explore", "tv", "accounts", "share"].includes(h?.toLowerCase()) ? null : okHandle(h);
    },
    url: (h) => `https://www.instagram.com/${h}/`,
  },
};

export const platformOf = (p) => {
  if (!CREATOR_PLATFORMS.includes(p) || !PLATFORMS[p]) throw new UserError("Plataforma desconocida");
  return PLATFORMS[p];
};

// Descarga la foto y la guarda reducida (WebP 800 px) en el almacenamiento del sitio:
// los links de las plataformas caducan, así que no se enlazan directamente.
async function storeAvatar(url, imageHost) {
  try {
    if (!url || !imageHost.test(new URL(url).hostname)) return null;
    const r = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return null;
    const sharp = (await import("sharp")).default;
    const buf = await sharp(Buffer.from(await r.arrayBuffer())).rotate().resize(800, 800, { fit: "cover", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
    return await saveImage(new File([buf], "avatar.webp", { type: "image/webp" }));
  } catch (e) {
    logError("guardar foto de creadora", e);
    return null;
  }
}

const descOf = (d) => (d.about || d.tagline || "").slice(0, 600);

// Aplica los datos leídos a una entrada (sin pisar lo que editaste a mano)
async function apply(entry, d, cfg) {
  const now = new Date().toISOString();
  if (d.state !== "ok") {
    // Un error pasajero no marca el link como roto; un 404 sí
    entry.status = { state: d.state === "broken" ? "broken" : entry.status?.state === "broken" ? "broken" : "error", error: d.error, checkedAt: now };
    return entry;
  }
  const prev = entry.pt || {};
  const name = d.name.slice(0, 60), tagline = d.tagline.slice(0, 120), bio = descOf(d);
  if (!entry.name || entry.name === prev.name) entry.name = name;
  if (!entry.bio || entry.bio === prev.bio) entry.bio = bio;
  if (!entry.tagline || entry.tagline === prev.tagline) entry.tagline = tagline;
  let image = prev.image || null;
  // Foto nueva solo si cambió en la plataforma; si pusiste otra a mano, se respeta
  const avatarKey = d.avatarKey || d.avatar.split("?")[0];
  if (avatarKey && avatarKey !== prev.avatarKey) {
    const saved = await storeAvatar(d.avatar, cfg.imageHost);
    if (saved) {
      const old = prev.image;
      if (!entry.image || entry.image === old) entry.image = saved;
      if (old && old !== entry.image) await deleteImage(old); // la foto anterior de la plataforma ya no se usa
      image = saved;
    }
  }
  if (Number.isFinite(d.posts)) entry.posts = d.posts;
  if (Number.isFinite(d.likes)) entry.likes = d.likes;
  entry.vanity = d.handle;
  entry.url = cfg.url(d.handle);
  entry.pt = { sourceId: d.sourceId, name, bio, tagline, image, avatarKey: image ? avatarKey : prev.avatarKey };
  entry.status = { state: "ok", checkedAt: now };
  return entry;
}

// Saca los links (y los "@usuario" donde se acepten) de la lista pegada. El resto del renglón es el nombre.
function parseList(cfg, text) {
  return String(text || "").split("\n").flatMap((line) => {
    const words = line.split(/\s+/).filter(Boolean);
    const clean = (w) => w.replace(/[,;|]+$/, "");
    const isLink = (w) => /^(https?:\/\/)?([\w-]+\.)+com\//i.test(w) || (cfg.at && /^@[\w.]{2,30}$/.test(clean(w)));
    const links = words.filter(isLink).map(clean);
    const name = links.length === 1 ? words.filter((w) => !isLink(w)).join(" ").replace(/^[\s|,;:–—-]+|[\s|,;:–—-]+$/g, "") : "";
    return links.map((link) => ({ link, name }));
  });
}

// Añade uno o varios links (uno por línea). Devuelve { added, skipped }
export async function addCreators(platform, text) {
  const cfg = platformOf(platform);
  const list = await getCreators(platform);
  const known = new Set(list.map((p) => p.vanity.toLowerCase()));
  const added = [], skipped = [];
  for (const { link, name } of parseList(cfg, text)) {
    const handle = link.startsWith("@") ? okHandle(link.slice(1)) : cfg.handleFromLink(link);
    if (!handle) { skipped.push(`${link} (no es un link de ${cfg.label})`); continue; }
    if (known.has(handle.toLowerCase())) { skipped.push(`${handle} (ya está)`); continue; }
    known.add(handle.toLowerCase());
    const entry = {
      id: `${CREATOR_PREFIX[platform]}${crypto.randomBytes(4).toString("hex")}`,
      vanity: handle, url: cfg.url(handle),
      name: cfg.manual ? (name || handle).slice(0, 60) : "", tagline: "", bio: "", image: "", country: "", tags: [],
      featured: false, hidden: false, createdAt: new Date().toISOString(),
      status: { state: cfg.manual ? "ok" : "pending" },
    };
    list.push(entry);
    added.push(entry);
  }
  await saveCreators(platform, list);
  return { added, skipped };
}

const pick = (o, keys) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));

// Vuelve a leer UNA página y guarda el resultado (el admin lo llama una por una para mostrar el avance)
export async function refreshCreator(platform, id) {
  const cfg = platformOf(platform);
  if (cfg.manual) throw new UserError(`${cfg.label} no permite leer sus páginas: edita los datos a mano`);
  const entry = (await getCreators(platform)).find((p) => p.id === id);
  if (!entry) throw new UserError("Ya no existe");
  await apply(entry, await cfg.read(entry.vanity), cfg);
  // Guarda sobre la lista actual, por si cambió algo mientras se leía la página
  const fresh = await getCreators(platform);
  const i = fresh.findIndex((p) => p.id === id);
  if (i === -1) return null;
  fresh[i] = { ...fresh[i], ...pick(entry, ["name", "bio", "tagline", "image", "url", "vanity", "posts", "likes", "pt", "status"]) };
  await saveCreators(platform, fresh);
  return fresh[i];
}

// Para el cron diario: revisa todas, empezando por las que llevan más tiempo sin revisar
export async function refreshAllCreators(budgetMs = 240_000) {
  const started = Date.now();
  const report = {};
  const all = (await Promise.all(CREATOR_PLATFORMS.filter((pl) => !PLATFORMS[pl].manual).map(async (platform) => (await getCreators(platform)).map((p) => ({ ...p, platform })))))
    .flat()
    .sort((a, b) => new Date(a.status?.checkedAt || 0) - new Date(b.status?.checkedAt || 0));
  for (const p of all) {
    if (Date.now() - started > budgetMs) break;
    const r = (report[p.platform] ||= { checked: 0, broken: [], errors: 0 });
    const res = await refreshCreator(p.platform, p.id).catch((e) => {
      logError(`revisar ${p.platform} ${p.id}`, e);
      r.failed = (r.failed || 0) + 1;
      return null;
    });
    r.checked++;
    if (res?.status?.state === "broken") r.broken.push(res.name || res.vanity);
    if (res?.status?.state === "error") r.errors++;
    await new Promise((ok) => setTimeout(ok, 800)); // sin prisa, para no saturar a las plataformas
  }
  return report;
}

// Cambios a mano desde el admin
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export async function updateCreator(platform, id, body) {
  platformOf(platform);
  const list = await getCreators(platform);
  const i = list.findIndex((p) => p.id === id);
  if (i === -1) return null;
  const old = list[i];
  const image = str(body.image, 500);
  if (image && !(image.startsWith("/uploads/") || image.startsWith("https://"))) throw new UserError("Foto no válida");
  const name = str(body.name, 60);
  if (!name) throw new UserError("El nombre es obligatorio");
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
  await saveCreators(platform, list);
  // Foto subida a mano que reemplaza a otra también subida a mano → se borra la vieja
  if (old.image && old.image !== list[i].image && old.image !== old.pt?.image) await deleteImage(old.image);
  return list[i];
}

export async function deleteCreator(platform, id) {
  platformOf(platform);
  const list = await getCreators(platform);
  const p = list.find((x) => x.id === id);
  if (!p) return false;
  await saveCreators(platform, list.filter((x) => x.id !== id));
  for (const img of new Set([p.image, p.pt?.image].filter(Boolean))) await deleteImage(img);
  return p;
}
