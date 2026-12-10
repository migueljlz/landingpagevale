import { getFolders } from "@/lib/telegramSync";
import { getPublicProfiles, getPublicPatreons, SITE_NAME } from "@/lib/publicData";
import Gallery from "@/components/Gallery";

// La página se guarda ya generada 5 min (carga casi instantánea); el admin la refresca al guardar cambios
export const revalidate = 300;

export default async function Home() {
  const [visible, folders, patreons] = await Promise.all([getPublicProfiles(), getFolders(), getPublicPatreons()]);
  const joinLinks = folders.filter((f) => f.title).map((f) => ({ link: f.link, title: f.title, total: f.total }));
  return <Gallery profiles={visible} folders={joinLinks} siteName={SITE_NAME} hasPatreon={patreons.length > 0} />;
}
