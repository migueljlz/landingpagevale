import { getProfiles, getClicks } from "@/lib/store";
import { getFolders } from "@/lib/telegramSync";
import Gallery from "@/components/Gallery";
import { hiddenReason } from "@/lib/visibility";

export const dynamic = "force-dynamic";

// "12.4K" → 12400 (para perfiles creados a mano)
const parseMembers = (s) => {
  const m = String(s || "").replace(",", ".").match(/([\d.]+)\s*([KM]?)/i);
  return m ? Math.round(parseFloat(m[1]) * ({ K: 1e3, M: 1e6 }[m[2].toUpperCase()] || 1)) : 0;
};

export default async function Home() {
  const [profiles, clicks, folders] = await Promise.all([getProfiles(), getClicks(), getFolders()]);
  const visible = profiles
    .filter((p) => !hiddenReason(p))
    .map(({ tg, ...p }) => ({ ...p, clicks: Number(clicks[p.id]) || 0, membersCount: p.membersCount ?? parseMembers(p.members) }));
  const joinLinks = folders.filter((f) => f.title).map((f) => ({ link: f.link, title: f.title, total: f.total }));
  return <Gallery profiles={visible} folders={joinLinks} siteName={process.env.NEXT_PUBLIC_SITE_NAME || "Muse Club ❤️"} />;
}
