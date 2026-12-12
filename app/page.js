import { getPublicProfiles, getActiveSections, getPublicFolders, SITE_NAME } from "@/lib/publicData";
import { dailyPicks } from "@/lib/daily";
import { dayKey } from "@/lib/store";
import Gallery from "@/components/Gallery";

// La página se guarda ya generada 5 min (carga casi instantánea); el admin la refresca al guardar cambios
export const revalidate = 300;

export default async function Home() {
  const [visible, folders, sections] = await Promise.all([getPublicProfiles(), getPublicFolders(), getActiveSections()]);
  return <Gallery profiles={visible} folders={folders} siteName={SITE_NAME} sections={sections} daily={dailyPicks(visible, dayKey(Date.now()))} />;
}
