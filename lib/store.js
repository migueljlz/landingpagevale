// Almacenamiento con dos modos:
//  - Local (npm run dev): archivos en ./data (profiles.json, clicks.json, uploads/)
//  - Vercel: Upstash Redis para datos/clics + Vercel Blob para imágenes
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { UserError, logError } from "./errors";

const DATA_DIR = path.join(process.cwd(), "data");
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const PROFILES_FILE = path.join(DATA_DIR, "profiles.json");
const CLICKS_FILE = path.join(DATA_DIR, "clicks.json");

// Busca las variables aunque Vercel les haya puesto un prefijo distinto (p. ej. STORAGE_KV_REST_API_URL)
const env = process.env;
const findKey = (re, valueTest) => Object.keys(env).find((k) => re.test(k) && (!valueTest || valueTest(env[k] || "")));
const redisUrlKey =
  ["KV_REST_API_URL", "UPSTASH_REDIS_REST_URL"].find((k) => env[k]) ||
  findKey(/(REST_API_URL|REDIS_REST_URL)$/, (v) => v.startsWith("https://"));
const redisTokenKey =
  redisUrlKey &&
  [redisUrlKey.replace(/URL$/, "TOKEN"), "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_TOKEN"].find((k) => env[k]);
const REDIS_URL = redisUrlKey && env[redisUrlKey];
const REDIS_TOKEN = redisTokenKey && env[redisTokenKey];
const BLOB_TOKEN =
  env.BLOB_READ_WRITE_TOKEN || env[findKey(/READ_WRITE_TOKEN$/, (v) => v.startsWith("vercel_blob_rw_"))];
export const useRedis = Boolean(REDIS_URL && REDIS_TOKEN);
// Blob nuevo de Vercel: sin token, usa BLOB_STORE_ID + credencial OIDC automática de Vercel
const useBlob = Boolean(BLOB_TOKEN || env.BLOB_STORE_ID);

let redisClient;
export async function redis() {
  if (!redisClient) {
    const { Redis } = await import("@upstash/redis");
    redisClient = new Redis({ url: REDIS_URL, token: REDIS_TOKEN });
  }
  return redisClient;
}

export function storageStatus() {
  const onVercel = Boolean(env.VERCEL);
  if (!onVercel || (useRedis && useBlob)) return { data: useRedis ? "redis" : "local", images: useBlob ? "blob" : "local", problem: null };
  // Diagnóstico: solo NOMBRES de variables relacionadas, nunca sus valores
  const seen = Object.keys(env).filter((k) => /BLOB|KV_|REDIS|UPSTASH|STORAGE/.test(k)).sort();
  const hints = [];
  if (!useRedis && seen.some((k) => /REDIS_URL$|KV_URL$/.test(k)))
    hints.push("Hay un REDIS_URL pero falta la API REST: usa Upstash (no “Redis Cloud”) o añade UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN");
  if (!seen.length)
    hints.push("No se ve ninguna variable de almacenamiento: revisa que estén marcadas para “Production” y haz Redeploy");
  return {
    data: useRedis ? "redis" : "local",
    images: useBlob ? "blob" : "local",
    problem:
      "Falta conectar almacenamiento en Vercel: " +
      [!useRedis && "Upstash Redis (datos)", !useBlob && "Vercel Blob (imágenes)"].filter(Boolean).join(" y "),
    seen,
    hints,
    env: env.VERCEL_ENV,
  };
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}
async function writeJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(value, null, 2));
}

/* ---------- Perfiles ---------- */
export async function getProfiles() {
  if (useRedis) return (await (await redis()).get("mf:profiles")) || [];
  return readJson(PROFILES_FILE, []);
}

export async function saveProfiles(list) {
  if (useRedis) return (await redis()).set("mf:profiles", list);
  return writeJson(PROFILES_FILE, list);
}

/* ---------- Ajustes (link de la carpeta, última sincronización) ---------- */
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
export async function getSettings() {
  if (useRedis) return (await (await redis()).get("mf:settings")) || {};
  return readJson(SETTINGS_FILE, {});
}
export async function updateSettings(patch) {
  const s = { ...(await getSettings()), ...patch };
  if (useRedis) await (await redis()).set("mf:settings", s);
  else await writeJson(SETTINGS_FILE, s);
  return s;
}

export async function getProfile(id) {
  return (await getProfiles()).find((p) => p.id === id) || null;
}

export async function createProfile(data) {
  const list = await getProfiles();
  const profile = { ...data, id: crypto.randomUUID().slice(0, 8), createdAt: new Date().toISOString() };
  list.unshift(profile);
  await saveProfiles(list);
  return profile;
}

export async function updateProfile(id, data) {
  const list = await getProfiles();
  const i = list.findIndex((p) => p.id === id);
  if (i === -1) return null;
  const old = list[i];
  list[i] = { ...old, ...data, id, createdAt: old.createdAt };
  await saveProfiles(list);
  if (old.image && data.image && old.image !== data.image) await deleteImage(old.image);
  if (old.cover && old.cover !== data.cover) await deleteImage(old.cover);
  return list[i];
}

export async function deleteProfile(id) {
  const list = await getProfiles();
  const p = list.find((x) => x.id === id);
  if (!p) return false;
  const rest = list.filter((x) => x.id !== id);
  await saveProfiles(rest);
  await purgeProfiles([p], rest);
  return p;
}

// Borra lo que queda de perfiles ya quitados de la lista: sus imágenes y su contador de clics.
// (Los contadores por día se conservan para las estadísticas y caducan solos a los 16 días.)
export async function purgeProfiles(gone, remaining) {
  if (!gone.length) return;
  const images = (p) => [p.image, p.cover, p.tg?.image].filter(Boolean);
  const inUse = new Set(remaining.flatMap(images));
  for (const url of new Set(gone.flatMap(images))) if (!inUse.has(url)) await deleteImage(url);
  const ids = gone.map((p) => p.id);
  try {
    if (useRedis) await (await redis()).hdel("mf:clicks", ...ids);
    else {
      const c = await readJson(CLICKS_FILE, {});
      for (const id of ids) delete c[id];
      await writeJson(CLICKS_FILE, c);
    }
  } catch (e) {
    logError("borrar contadores de clics", e); // el contador suelto no se muestra en ningún lado
  }
}

/* ---------- Clics (contador de visitas a Telegram) ---------- */
export async function getClicks() {
  if (useRedis) return (await (await redis()).hgetall("mf:clicks")) || {};
  return readJson(CLICKS_FILE, {});
}

// Además del total, cada clic se apunta en el contador del día (se guardan 16 días): para la "Tendencia"
// y las estadísticas del admin. Los días se cuentan con la hora de México (o la de STATS_TZ).
const DAILY_FILE = path.join(DATA_DIR, "clicks-daily.json");
const VISITS_FILE = path.join(DATA_DIR, "visits-daily.json");
const TZ = process.env.STATS_TZ || "America/Mexico_City";
const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
export const dayKey = (d) => dayFmt.format(new Date(d)); // "2026-12-10"
export const lastDays = (n) => Array.from({ length: n }, (_, i) => dayKey(Date.now() - i * 86400_000));
const KEEP_DAYS = 16;

export async function addClick(id) {
  const today = dayKey(Date.now());
  if (useRedis) {
    const r = await redis();
    const p = r.pipeline();
    p.hincrby("mf:clicks", id, 1);
    p.hincrby(`mf:clicks:d:${today}`, id, 1);
    p.expire(`mf:clicks:d:${today}`, KEEP_DAYS * 86400);
    return p.exec();
  }
  const c = await readJson(CLICKS_FILE, {});
  c[id] = (Number(c[id]) || 0) + 1;
  await writeJson(CLICKS_FILE, c);
  const d = await readJson(DAILY_FILE, {});
  d[today] = { ...d[today], [id]: (Number(d[today]?.[id]) || 0) + 1 };
  const keep = new Set(lastDays(KEEP_DAYS));
  for (const k of Object.keys(d)) if (!keep.has(k)) delete d[k];
  await writeJson(DAILY_FILE, d);
}

// Clics de los últimos 7 días por perfil: { id: n }
export async function getRecentClicks() {
  const days = lastDays(7);
  let maps;
  if (useRedis) {
    const r = await redis();
    const p = r.pipeline();
    days.forEach((d) => p.hgetall(`mf:clicks:d:${d}`));
    maps = await p.exec();
  } else {
    const d = await readJson(DAILY_FILE, {});
    maps = days.map((k) => d[k]);
  }
  const out = {};
  for (const m of maps) for (const [id, n] of Object.entries(m || {})) out[id] = (out[id] || 0) + Number(n);
  return out;
}

/* ---------- Visitas al sitio (para las estadísticas del admin) ---------- */
// page: "home", una plataforma ("patreon", "tiktok"…), "descubre" o "chica:<id>" (además se suma en "all"); vid: id anónimo del navegador
// who: { device, country, city }. Se cuenta una vez por persona y día (la primera página que abre):
//   "dev:mobile", "pais:MX", "ciudad:MX|Guadalajara" ("pais:" / "ciudad:MX|" = sin identificar)
export async function addVisit(page, vid, who) {
  const audience = [`dev:${who.device}`, `pais:${who.country}`, `ciudad:${who.country}|${who.city}`];
  const today = dayKey(Date.now());
  if (useRedis) {
    const r = await redis();
    const p = r.pipeline();
    p.hincrby(`mf:visits:d:${today}`, "all", 1);
    p.hincrby(`mf:visits:d:${today}`, page, 1);
    p.expire(`mf:visits:d:${today}`, KEEP_DAYS * 86400);
    p.pfadd(`mf:uv:d:${today}`, vid);
    p.expire(`mf:uv:d:${today}`, KEEP_DAYS * 86400);
    // Lista exacta de quién ya se contó hoy (el contador de únicos es aproximado); solo hace falta durante el día
    p.sadd(`mf:aud:seen:${today}`, vid);
    p.expire(`mf:aud:seen:${today}`, 2 * 86400);
    const res = await p.exec();
    if (Number(res[5]) !== 1) return;
    const a = r.pipeline();
    for (const k of audience) a.hincrby(`mf:aud:d:${today}`, k, 1);
    a.expire(`mf:aud:d:${today}`, KEEP_DAYS * 86400);
    return a.exec();
  }
  const d = await readJson(VISITS_FILE, {});
  const day = (d[today] ||= { counts: {}, visitors: [] });
  day.counts.all = (day.counts.all || 0) + 1;
  day.counts[page] = (day.counts[page] || 0) + 1;
  if (!day.visitors.includes(vid)) {
    day.visitors.push(vid);
    day.audience ||= {};
    for (const k of audience) day.audience[k] = (day.audience[k] || 0) + 1;
  }
  const keep = new Set(lastDays(KEEP_DAYS));
  for (const k of Object.keys(d)) if (!keep.has(k)) delete d[k];
  await writeJson(VISITS_FILE, d);
}

// Últimos 14 días, del más reciente al más antiguo:
// { days: [{ date, visits: {all, home, …}, visitors, clicks: {id: n}, audience: {"pais:MX": n, …} }], week: únicos 7 días, prevWeek: únicos 7 días anteriores }
export async function getDailyStats() {
  const days = lastDays(14);
  if (useRedis) {
    const r = await redis();
    const p = r.pipeline();
    for (const d of days) {
      p.hgetall(`mf:visits:d:${d}`);
      p.pfcount(`mf:uv:d:${d}`);
      p.hgetall(`mf:clicks:d:${d}`);
      p.hgetall(`mf:aud:d:${d}`);
    }
    const uv = days.map((d) => `mf:uv:d:${d}`);
    p.pfcount(...uv.slice(0, 7));
    p.pfcount(...uv.slice(7));
    const res = await p.exec();
    return {
      days: days.map((date, i) => ({
        date,
        visits: numMap(res[i * 4]),
        visitors: Number(res[i * 4 + 1]) || 0,
        clicks: numMap(res[i * 4 + 2]),
        audience: numMap(res[i * 4 + 3]),
      })),
      week: Number(res[days.length * 4]) || 0,
      prevWeek: Number(res[days.length * 4 + 1]) || 0,
    };
  }
  const [v, c] = await Promise.all([readJson(VISITS_FILE, {}), readJson(DAILY_FILE, {})]);
  const uniq = (ds) => new Set(ds.flatMap((d) => v[d]?.visitors || [])).size;
  return {
    days: days.map((date) => ({
      date,
      visits: numMap(v[date]?.counts),
      visitors: v[date]?.visitors?.length || 0,
      clicks: numMap(c[date]),
      audience: numMap(v[date]?.audience),
    })),
    week: uniq(days.slice(0, 7)),
    prevWeek: uniq(days.slice(7)),
  };
}
const numMap = (m) => Object.fromEntries(Object.entries(m || {}).map(([k, x]) => [k, Number(x) || 0]));

/* ---------- Imágenes ---------- */
const EXT = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif" };

export async function saveImage(file) {
  const ext = EXT[file.type];
  if (!ext) throw new UserError("Formato de imagen no permitido");
  const name = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  if (useBlob) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`friends/${name}`, file, { access: "public", contentType: file.type, token: BLOB_TOKEN });
    return blob.url;
  }
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${name}`;
}

export async function deleteImage(url) {
  try {
    if (url.startsWith("/uploads/")) {
      await fs.unlink(path.join(UPLOAD_DIR, path.basename(url)));
    } else if (useBlob && url.includes(".blob.vercel-storage.com")) {
      const { del } = await import("@vercel/blob");
      await del(url, { token: BLOB_TOKEN });
    }
  } catch (e) {
    if (e.code !== "ENOENT") logError("borrar imagen", e); // que el archivo local ya no exista es normal
  }
}

export async function readLocalUpload(name) {
  const safe = path.basename(name);
  return fs.readFile(path.join(UPLOAD_DIR, safe));
}

// Borra imágenes subidas que ya no usa ningún perfil (p. ej. de una sincronización interrumpida)
export async function cleanupOrphanImages() {
  const [profiles, ...creators] = await Promise.all([getProfiles(), ...CREATOR_PLATFORMS.map(getCreators)]);
  const used = new Set([...profiles, ...creators.flat()].flatMap((p) => [p.image, p.cover, p.tg?.image, p.pt?.image].filter(Boolean)));
  let removed = 0;
  if (useBlob) {
    const { list, del } = await import("@vercel/blob");
    let cursor;
    do {
      const page = await list({ prefix: "friends/", cursor, token: BLOB_TOKEN });
      const orphans = page.blobs.filter((b) => !used.has(b.url) && Date.now() - new Date(b.uploadedAt) > 3600_000).map((b) => b.url);
      if (orphans.length) { await del(orphans, { token: BLOB_TOKEN }); removed += orphans.length; }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  } else {
    const files = await fs.readdir(UPLOAD_DIR).catch(() => []);
    for (const f of files) {
      if (!used.has(`/uploads/${f}`)) { await fs.unlink(path.join(UPLOAD_DIR, f)).catch((e) => logError("limpiar imágenes", e)); removed++; }
    }
  }
  return removed;
}

/* ---------- Creadoras de otras plataformas (Patreon, Fanvue, TikTok, Instagram), una lista por plataforma ---------- */
export const CREATOR_PLATFORMS = ["patreon", "fanvue", "tiktok", "instagram"];
const CREATOR_KEYS = { patreon: "patreons", fanvue: "fanvues", tiktok: "tiktoks", instagram: "instagrams" };
// Con qué empieza el id de cada una (así se sabe de qué plataforma es un clic)
export const CREATOR_PREFIX = { patreon: "pt", fanvue: "fv", tiktok: "tk", instagram: "ig" };
export async function getCreators(platform) {
  const key = CREATOR_KEYS[platform];
  if (!key) return [];
  if (useRedis) return (await (await redis()).get(`mf:${key}`)) || [];
  return readJson(path.join(DATA_DIR, `${key}.json`), []);
}
export async function saveCreators(platform, list) {
  const key = CREATOR_KEYS[platform];
  if (!key) throw new UserError("Plataforma desconocida");
  if (useRedis) return (await redis()).set(`mf:${key}`, list);
  return writeJson(path.join(DATA_DIR, `${key}.json`), list);
}
// Busca una creadora por id en todas las plataformas
export async function findCreator(id) {
  for (const platform of CREATOR_PLATFORMS) {
    const c = (await getCreators(platform)).find((x) => x.id === id);
    if (c) return { ...c, platform };
  }
  return null;
}

/* ---------- Administradores adicionales (el súper admin vive en las variables de entorno) ---------- */
const ADMINS_FILE = path.join(DATA_DIR, "admins.json");
export async function getAdmins() {
  if (useRedis) return (await (await redis()).get("mf:admins")) || [];
  return readJson(ADMINS_FILE, []);
}
export async function saveAdmins(list) {
  if (useRedis) return (await redis()).set("mf:admins", list);
  return writeJson(ADMINS_FILE, list);
}

/* ---------- Límite de intentos de login ---------- */
// Intentos por conexión (o por usuario) cada 15 minutos. En local se llevan en memoria.
// A partir de LOGIN_MAX fallos: con captcha se exige la verificación y sin él se bloquea la conexión.
export const LOGIN_MAX = 5;
export const LOGIN_BLOCK = 10; // bloqueo de la conexión cuando hay captcha
const LOGIN_WINDOW = 15 * 60; // segundos
const localAttempts = new Map();

// Suma un intento. Devuelve cuántos van y los segundos que faltan para empezar de cero.
export async function countLoginAttempt(key) {
  if (useRedis) {
    const k = `mf:login:${key}`;
    const p = (await redis()).multi();
    p.set(k, 0, { ex: LOGIN_WINDOW, nx: true });
    p.incr(k);
    p.ttl(k);
    const [, count, ttl] = await p.exec();
    return { count: Number(count), wait: Number(ttl) };
  }
  const now = Date.now();
  for (const [k, v] of localAttempts) if (v.until <= now) localAttempts.delete(k);
  const a = localAttempts.get(key) || { count: 0, until: now + LOGIN_WINDOW * 1000 };
  a.count++;
  localAttempts.set(key, a);
  return { count: a.count, wait: Math.ceil((a.until - now) / 1000) };
}

export async function clearLoginAttempts(key) {
  if (useRedis) return (await redis()).del(`mf:login:${key}`);
  localAttempts.delete(key);
}
