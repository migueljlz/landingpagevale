import { getPublicProfiles, getPublicCreators, SITE_NAME } from "@/lib/publicData";
import { CREATOR_PLATFORMS } from "@/lib/store";
import Discover from "@/components/Discover";

export const revalidate = 300;
export const metadata = {
  title: `Descubre · ${SITE_NAME}`,
  description: "Desliza y descubre chicas IA de Telegram, Patreon, Fanvue, TikTok e Instagram: a la izquierda descartas, a la derecha ves otras parecidas.",
  alternates: { canonical: "/descubre" },
};

// Solo lo que necesita la tarjeta (la página pesa menos)
const slim = (p, platform) => ({
  id: p.id,
  platform,
  name: p.name,
  image: p.cover || p.image,
  bio: p.tagline || p.bio || "",
  country: p.country || "",
  tags: (p.tags || []).slice(0, 6),
  members: p.membersCount || 0,
  postsPerDay: p.postsPerDay || 0,
  featured: Boolean(p.featured),
});

export default async function DiscoverPage() {
  const [tg, ...lists] = await Promise.all([getPublicProfiles(), ...CREATOR_PLATFORMS.map(getPublicCreators)]);
  const items = [
    ...tg.filter((p) => p.image && p.image !== "/placeholder.svg").map((p) => slim(p, "telegram")),
    ...CREATOR_PLATFORMS.flatMap((pl, i) => lists[i].map((p) => slim(p, pl))),
  ];
  return <Discover items={items} siteName={SITE_NAME} />;
}
