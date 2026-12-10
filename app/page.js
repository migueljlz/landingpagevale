import { getPublicProfiles, getActiveSections, getPublicFolders, SITE_NAME } from "@/lib/publicData";
import Gallery from "@/components/Gallery";

// La página se guarda ya generada 5 min (carga casi instantánea); el admin la refresca al guardar cambios
export const revalidate = 300;

export default async function Home() {
  const [visible, folders, sections] = await Promise.all([getPublicProfiles(), getPublicFolders(), getActiveSections()]);
  return <Gallery profiles={visible} folders={folders} siteName={SITE_NAME} sections={sections} />;
}
