// Perfiles que ve el público (sin datos internos de la sincronización)
import { getProfiles, getRecentClicks, getPatreons } from "./store";
import { visibleProfiles } from "./visibility";
import { parseMembers } from "./format";

export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "Muse Club ❤️";

// clicks = clics de los últimos 7 días (para "Tendencia aquí")
export async function getPublicProfiles() {
  const [profiles, clicks] = await Promise.all([getProfiles(), getRecentClicks()]);
  return visibleProfiles(profiles).map(({ tg, ...p }) => ({
    ...p,
    username: tg?.username || null,
    clicks: Number(clicks[p.id]) || 0,
    membersCount: p.membersCount ?? parseMembers(p.members),
  }));
}

// Patreons visibles: ni ocultos a mano ni con el link roto
export async function getPublicPatreons() {
  const [list, clicks] = await Promise.all([getPatreons(), getRecentClicks()]);
  return list
    .filter((p) => !p.hidden && p.status?.state !== "broken" && p.image)
    .map(({ pt, status, url, ...p }) => ({ ...p, clicks: Number(clicks[p.id]) || 0 }));
}
