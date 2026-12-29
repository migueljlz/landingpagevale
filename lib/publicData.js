// Perfiles que ve el público (sin datos internos de la sincronización)
// Las lecturas van dentro de unstable_cache: Redis usa peticiones "sin caché" y, sueltas,
// romperían las páginas guardadas 5 min (ERROR DYNAMIC_SERVER_USAGE). El admin refresca la etiqueta al guardar.
import { unstable_cache } from "next/cache";
import { getProfiles, getClicks, getRecentClicks, getCreators, CREATOR_PLATFORMS } from "./store";
import { getFolders, folderLabel } from "./telegramSync";
import { visibleProfiles } from "./visibility";
import { parseMembers } from "./format";

export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "El Club de Valeria ❤️";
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

// Creadoras visibles de una plataforma (Patreon, Fanvue, TikTok, Instagram): ni ocultas a mano ni con el link roto
const publicCreators = (platform) => unstable_cache(async () => {
  const [list, clicks, total] = await Promise.all([getCreators(platform), getRecentClicks(), getClicks()]);
  return list
    .filter((p) => !p.hidden && p.status?.state !== "broken" && p.image)
    .map(({ pt, status, url, ...p }) => ({ ...p, clicks: Number(clicks[p.id]) || 0, totalClicks: Number(total[p.id]) || 0 }));
}, [`public-creators-${platform}`], opts);
const creatorGetters = Object.fromEntries(CREATOR_PLATFORMS.map((pl) => [pl, publicCreators(pl)]));
export const getPublicCreators = (platform) => creatorGetters[platform]?.() ?? Promise.resolve([]);

// Plataformas con al menos una creadora visible (para mostrar sus secciones en el menú)
export async function getActiveSections() {
  const counts = await Promise.all(CREATOR_PLATFORMS.map(async (pl) => [pl, (await getPublicCreators(pl)).length]));
  return counts.filter(([, n]) => n > 0).map(([pl]) => pl);
}

// Links de las carpetas para la tarjeta "¿Las quieres a todas?"
export const getPublicFolders = unstable_cache(async () => {
  const folders = await getFolders();
  return folders.filter((f) => f.title).map((f) => ({ slug: f.slug, link: f.link, title: folderLabel(f), total: f.total }));
}, ["public-folders"], opts);

// Todos los perfiles (para redirigir un canal duplicado a la chica que sí se muestra)
export const getAllProfilesCached = unstable_cache(async () => getProfiles(), ["all-profiles"], opts);
