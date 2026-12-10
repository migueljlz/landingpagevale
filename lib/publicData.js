// Perfiles que ve el público (sin datos internos de la sincronización)
import { getProfiles, getClicks } from "./store";
import { visibleProfiles } from "./visibility";
import { parseMembers } from "./format";

export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "Muse Club ❤️";

export async function getPublicProfiles() {
  const [profiles, clicks] = await Promise.all([getProfiles(), getClicks()]);
  return visibleProfiles(profiles).map(({ tg, ...p }) => ({
    ...p,
    username: tg?.username || null,
    clicks: Number(clicks[p.id]) || 0,
    membersCount: p.membersCount ?? parseMembers(p.members),
  }));
}
