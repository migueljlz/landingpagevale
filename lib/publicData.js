// Perfiles que ve el público (sin datos internos de la sincronización)
// Las lecturas van dentro de unstable_cache: Redis usa peticiones "sin caché" y, sueltas,
// romperían las páginas guardadas 5 min (ERROR DYNAMIC_SERVER_USAGE). El admin refresca la etiqueta al guardar.
import { unstable_cache } from "next/cache";
import { getProfiles, getRecentClicks, getPatreons } from "./store";
import { getFolders } from "./telegramSync";
import { visibleProfiles } from "./visibility";
import { parseMembers } from "./format";

export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "Muse Club ❤️";
export const PUBLIC_TAG = "public-data";
const opts = { revalidate: 300, tags: [PUBLIC_TAG] };

// clicks = clics de los últimos 7 días (para "Tendencia aquí")
export const getPublicProfiles = unstable_cache(async () => {
  const [profiles, clicks] = await Promise.all([getProfiles(), getRecentClicks()]);
  return visibleProfiles(profiles).map(({ tg, ...p }) => ({
    ...p,
    username: tg?.username || null,
    clicks: Number(clicks[p.id]) || 0,
    membersCount: p.membersCount ?? parseMembers(p.members),
  }));
}, ["public-profiles"], opts);

// Patreons visibles: ni ocultos a mano ni con el link roto
export const getPublicPatreons = unstable_cache(async () => {
  const [list, clicks] = await Promise.all([getPatreons(), getRecentClicks()]);
  return list
    .filter((p) => !p.hidden && p.status?.state !== "broken" && p.image)
    .map(({ pt, status, url, ...p }) => ({ ...p, clicks: Number(clicks[p.id]) || 0 }));
}, ["public-patreons"], opts);

// Links de las carpetas para la tarjeta "¿Las quieres a todas?"
export const getPublicFolders = unstable_cache(async () => {
  const folders = await getFolders();
  return folders.filter((f) => f.title).map((f) => ({ link: f.link, title: f.title, total: f.total }));
}, ["public-folders"], opts);

// Todos los perfiles (para redirigir un canal duplicado a la chica que sí se muestra)
export const getAllProfilesCached = unstable_cache(async () => getProfiles(), ["all-profiles"], opts);
