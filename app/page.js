import { getFolders } from "@/lib/telegramSync";
import { getPublicProfiles, SITE_NAME } from "@/lib/publicData";
import Gallery from "@/components/Gallery";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [visible, folders] = await Promise.all([getPublicProfiles(), getFolders()]);
  const joinLinks = folders.filter((f) => f.title).map((f) => ({ link: f.link, title: f.title, total: f.total }));
  return <Gallery profiles={visible} folders={joinLinks} siteName={SITE_NAME} />;
}
