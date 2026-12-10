import { getPublicProfiles, getActiveSections } from "@/lib/publicData";
import { SITE_URL } from "@/lib/site";

// Lista para Google de todas las páginas públicas (se regenera cada hora)
export const revalidate = 3600;

export default async function sitemap() {
  const [profiles, sections] = await Promise.all([getPublicProfiles(), getActiveSections()]);
  const now = new Date();
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/descubre`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    ...sections.map((s) => ({ url: `${SITE_URL}/${s}`, lastModified: now, changeFrequency: "daily", priority: 0.8 })),
    ...profiles.map((p) => ({
      url: `${SITE_URL}/chica/${p.id}`,
      lastModified: new Date(p.lastPostAt || p.createdAt || now),
      changeFrequency: "weekly",
      priority: 0.7,
    })),
  ];
}
